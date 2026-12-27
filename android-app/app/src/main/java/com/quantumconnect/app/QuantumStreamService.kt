package com.quantumconnect.app

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.PixelFormat
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.util.DisplayMetrics
import android.view.WindowManager
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.ByteArrayOutputStream
import java.io.InputStreamReader
import java.io.OutputStream
import java.net.Inet4Address
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicReference

class QuantumStreamService : Service() {

    companion object {
        const val ACTION_START = "com.quantumconnect.app.ACTION_START_STREAM"
        const val ACTION_STOP = "com.quantumconnect.app.ACTION_STOP_STREAM"
        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_RESULT_DATA = "result_data"
        const val STREAM_PORT = 8765
        private const val CHANNEL_ID = "quantum_connect_stream"
        private const val NOTIF_ID = 7001

        private val _isStreaming = MutableStateFlow(false)
        val isStreaming: StateFlow<Boolean> = _isStreaming.asStateFlow()

        private val _streamUrl = MutableStateFlow("")
        val streamUrl: StateFlow<String> = _streamUrl.asStateFlow()

        fun getLocalIpAddress(): String {
            return try {
                val interfaces = NetworkInterface.getNetworkInterfaces()
                while (interfaces.hasMoreElements()) {
                    val iface = interfaces.nextElement()
                    if (!iface.isUp || iface.isLoopback) continue
                    val addrs = iface.inetAddresses
                    while (addrs.hasMoreElements()) {
                        val addr = addrs.nextElement()
                        if (addr is Inet4Address && !addr.isLoopbackAddress) {
                            return addr.hostAddress ?: "127.0.0.1"
                        }
                    }
                }
                "127.0.0.1"
            } catch (_: Exception) {
                "127.0.0.1"
            }
        }
    }

    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var captureThread: HandlerThread? = null
    private var captureHandler: Handler? = null
    private var serverSocket: ServerSocket? = null
    private val clientPool = Executors.newCachedThreadPool()
    private val latestJpeg = AtomicReference<ByteArray?>(null)
    private val iconCache = ConcurrentHashMap<String, ByteArray>()
    @Volatile private var running = false
    private var captureWidth = 720
    private var captureHeight = 1280

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopStreaming()
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_START -> {
                startForegroundNotification()
                val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED)
                val resultData: Intent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    intent.getParcelableExtra(EXTRA_RESULT_DATA, Intent::class.java)
                } else {
                    @Suppress("DEPRECATION")
                    intent.getParcelableExtra(EXTRA_RESULT_DATA)
                }
                if (resultCode == Activity.RESULT_OK && resultData != null) {
                    startProjectionAndServer(resultCode, resultData)
                } else {
                    stopStreaming()
                    stopSelf()
                }
            }
        }
        return START_NOT_STICKY
    }

    private fun startForegroundNotification() {
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Quantum Connect Live Stream",
                NotificationManager.IMPORTANCE_LOW
            )
            manager.createNotificationChannel(channel)
        }
        val ip = getLocalIpAddress()
        val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, CHANNEL_ID)
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
        }
        val notification = builder
            .setContentTitle("Quantum Connect Hosting Apps")
            .setContentText("Ready for your other devices at http://$ip:$STREAM_PORT")
            .setSmallIcon(android.R.drawable.ic_menu_camera)
            .setOngoing(true)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIF_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
            )
        } else {
            startForeground(NOTIF_ID, notification)
        }
    }

    private fun startProjectionAndServer(resultCode: Int, data: Intent) {
        stopStreaming()

        val metrics = DisplayMetrics()
        val wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        @Suppress("DEPRECATION")
        wm.defaultDisplay.getRealMetrics(metrics)

        val scale = if (metrics.widthPixels > 720) 720f / metrics.widthPixels.toFloat() else 1f
        captureWidth = (metrics.widthPixels * scale).toInt().coerceAtLeast(360)
        captureHeight = (metrics.heightPixels * scale).toInt().coerceAtLeast(640)
        val density = metrics.densityDpi

        val projectionManager =
            getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val projection = projectionManager.getMediaProjection(resultCode, data) ?: return
        mediaProjection = projection

        val thread = HandlerThread("QuantumCapture").apply { start() }
        captureThread = thread
        val handler = Handler(thread.looper)
        captureHandler = handler

        projection.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() {
                stopStreaming()
                stopSelf()
            }
        }, handler)

        val reader = ImageReader.newInstance(captureWidth, captureHeight, PixelFormat.RGBA_8888, 2)
        imageReader = reader

        var lastEncodeMs = 0L
        reader.setOnImageAvailableListener({ r ->
            val img = r.acquireLatestImage() ?: return@setOnImageAvailableListener
            try {
                val now = System.currentTimeMillis()
                if (now - lastEncodeMs < 40L) return@setOnImageAvailableListener
                lastEncodeMs = now

                val plane = img.planes[0]
                val buffer = plane.buffer
                val pixelStride = plane.pixelStride
                val rowStride = plane.rowStride
                val rowPadding = rowStride - pixelStride * captureWidth
                val bitmapWidth = captureWidth + rowPadding / pixelStride

                val rawBitmap = Bitmap.createBitmap(bitmapWidth, captureHeight, Bitmap.Config.ARGB_8888)
                rawBitmap.copyPixelsFromBuffer(buffer)
                val cropped = if (bitmapWidth != captureWidth) {
                    Bitmap.createBitmap(rawBitmap, 0, 0, captureWidth, captureHeight).also {
                        rawBitmap.recycle()
                    }
                } else {
                    rawBitmap
                }

                val out = ByteArrayOutputStream()
                cropped.compress(Bitmap.CompressFormat.JPEG, 72, out)
                cropped.recycle()
                latestJpeg.set(out.toByteArray())
            } catch (_: Exception) {
                // Skip transient frame conversion errors
            } finally {
                img.close()
            }
        }, handler)

        virtualDisplay = projection.createVirtualDisplay(
            "QuantumConnectStream",
            captureWidth,
            captureHeight,
            density,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            reader.surface,
            null,
            handler
        )

        running = true
        val ip = getLocalIpAddress()
        _streamUrl.value = "http://$ip:$STREAM_PORT"
        _isStreaming.value = true

        startHttpServer()
    }

    private fun startHttpServer() {
        clientPool.execute {
            try {
                val server = ServerSocket(STREAM_PORT)
                server.reuseAddress = true
                serverSocket = server
                while (running && !server.isClosed) {
                    val socket = server.accept()
                    clientPool.execute { handleClient(socket) }
                }
            } catch (_: Exception) {
                // Server socket closed on stop
            }
        }
    }

    private fun parseQueryParam(queryStr: String, key: String): String {
        return queryStr.split("&")
            .firstOrNull { it.startsWith("$key=") }
            ?.substringAfter("$key=")
            ?.let { URLDecoder.decode(it, "UTF-8") }
            .orEmpty()
    }

    private fun drawableToPngBytes(drawable: Drawable): ByteArray {
        val size = 96
        val bmp = if (drawable is BitmapDrawable && drawable.bitmap != null) {
            Bitmap.createScaledBitmap(drawable.bitmap, size, size, true)
        } else {
            Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888).also { b ->
                val c = Canvas(b)
                drawable.setBounds(0, 0, size, size)
                drawable.draw(c)
            }
        }
        val out = ByteArrayOutputStream()
        bmp.compress(Bitmap.CompressFormat.PNG, 90, out)
        return out.toByteArray()
    }

    private fun handleClient(socket: Socket) {
        socket.use { s ->
            try {
                s.soTimeout = 15000
                val reader = BufferedReader(InputStreamReader(s.getInputStream()))
                val requestLine = reader.readLine() ?: return
                val parts = requestLine.split(" ")
                val method = parts.getOrElse(0) { "GET" }
                val rawPath = parts.getOrElse(1) { "/" }
                val pathOnly = rawPath.substringBefore("?")
                val queryStr = rawPath.substringAfter("?", "")

                while (true) {
                    val line = reader.readLine() ?: break
                    if (line.isEmpty()) break
                }

                val out = s.getOutputStream()

                if (method == "OPTIONS") {
                    writeCorsResponse(out, "204 No Content", "text/plain", ByteArray(0))
                    return
                }

                when (pathOnly) {
                    "/status", "/health" -> {
                        val json = JSONObject().apply {
                            put("ok", true)
                            put("ready", latestJpeg.get() != null)
                            put("streaming", running)
                            put("device", "${Build.MANUFACTURER} ${Build.MODEL}")
                            put("width", captureWidth)
                            put("height", captureHeight)
                            put("streamUrl", _streamUrl.value)
                        }.toString()
                        writeCorsResponse(out, "200 OK", "application/json", json.toByteArray())
                    }

                    "/apps" -> {
                        val launchIntent = Intent(Intent.ACTION_MAIN, null).apply {
                            addCategory(Intent.CATEGORY_LAUNCHER)
                        }
                        val resolved = packageManager.queryIntentActivities(launchIntent, 0)
                        val arr = JSONArray()
                        val seen = HashSet<String>()
                        for (ri in resolved) {
                            val pkg = ri.activityInfo?.packageName ?: continue
                            if (pkg == applicationContext.packageName) continue
                            if (!seen.add(pkg)) continue
                            val label = ri.loadLabel(packageManager)?.toString() ?: pkg
                            arr.put(JSONObject().apply {
                                put("name", label)
                                put("packageName", pkg)
                            })
                        }
                        val payload = JSONObject().apply {
                            put("device", "${Build.MANUFACTURER} ${Build.MODEL}")
                            put("apps", arr)
                        }.toString()
                        writeCorsResponse(out, "200 OK", "application/json", payload.toByteArray())
                    }

                    "/icon" -> {
                        val pkg = parseQueryParam(queryStr, "pkg")
                        val pngBytes = iconCache[pkg] ?: try {
                            val d = packageManager.getApplicationIcon(pkg)
                            drawableToPngBytes(d).also { iconCache[pkg] = it }
                        } catch (_: Exception) {
                            createFallbackFrame()
                        }
                        writeCorsResponse(out, "200 OK", "image/png", pngBytes)
                    }

                    "/launch" -> {
                        val pkgParam = parseQueryParam(queryStr, "pkg")
                        val launch = if (pkgParam.isNotEmpty()) {
                            packageManager.getLaunchIntentForPackage(pkgParam)
                        } else null

                        val ok = if (launch != null) {
                            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                            startActivity(launch)
                            true
                        } else {
                            false
                        }
                        val json = JSONObject().apply {
                            put("ok", ok)
                            put("packageName", pkgParam)
                        }.toString()
                        writeCorsResponse(out, "200 OK", "application/json", json.toByteArray())
                    }

                    "/nav" -> {
                        val action = parseQueryParam(queryStr, "action")
                        if (action == "home") {
                            val homeIntent = Intent(Intent.ACTION_MAIN).apply {
                                addCategory(Intent.CATEGORY_HOME)
                                flags = Intent.FLAG_ACTIVITY_NEW_TASK
                            }
                            startActivity(homeIntent)
                        }
                        val json = JSONObject().apply {
                            put("ok", true)
                            put("action", action)
                        }.toString()
                        writeCorsResponse(out, "200 OK", "application/json", json.toByteArray())
                    }

                    "/frame.jpg" -> {
                        val jpg = waitForFirstFrame() ?: createFallbackFrame()
                        writeCorsResponse(out, "200 OK", "image/jpeg", jpg)
                    }

                    "/stream", "/stream.mjpeg" -> {
                        s.soTimeout = 0
                        val header = (
                            "HTTP/1.1 200 OK\r\n" +
                                "Access-Control-Allow-Origin: *\r\n" +
                                "Cache-Control: no-cache, no-store, must-revalidate\r\n" +
                                "Pragma: no-cache\r\n" +
                                "Connection: close\r\n" +
                                "Content-Type: multipart/x-mixed-replace; boundary=frame\r\n\r\n"
                            ).toByteArray()
                        out.write(header)
                        out.flush()

                        while (running && !s.isClosed) {
                            val frame = latestJpeg.get() ?: createFallbackFrame()
                            val partHeader = (
                                "--frame\r\n" +
                                    "Content-Type: image/jpeg\r\n" +
                                    "Content-Length: ${frame.size}\r\n\r\n"
                                ).toByteArray()
                            out.write(partHeader)
                            out.write(frame)
                            out.write("\r\n".toByteArray())
                            out.flush()
                            Thread.sleep(45)
                        }
                    }

                    else -> {
                        val html = buildBuiltInViewerHtml()
                        writeCorsResponse(out, "200 OK", "text/html; charset=utf-8", html.toByteArray())
                    }
                }
            } catch (_: Exception) {
                // Client disconnected
            }
        }
    }

    private fun waitForFirstFrame(): ByteArray? {
        repeat(20) {
            val frame = latestJpeg.get()
            if (frame != null) return frame
            Thread.sleep(100)
        }
        return latestJpeg.get()
    }

    private fun createFallbackFrame(): ByteArray {
        val bmp = Bitmap.createBitmap(360, 640, Bitmap.Config.ARGB_8888)
        bmp.eraseColor(0xFF0B0D14.toInt())
        val out = ByteArrayOutputStream()
        bmp.compress(Bitmap.CompressFormat.JPEG, 70, out)
        bmp.recycle()
        return out.toByteArray()
    }

    private fun writeCorsResponse(out: OutputStream, status: String, contentType: String, body: ByteArray) {
        val headers = (
            "HTTP/1.1 $status\r\n" +
                "Access-Control-Allow-Origin: *\r\n" +
                "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n" +
                "Access-Control-Allow-Headers: Content-Type\r\n" +
                "Cache-Control: no-cache\r\n" +
                "Content-Type: $contentType\r\n" +
                "Content-Length: ${body.size}\r\n" +
                "Connection: close\r\n\r\n"
            ).toByteArray()
        out.write(headers)
        if (body.isNotEmpty()) out.write(body)
        out.flush()
    }

    private fun buildBuiltInViewerHtml(): String = """
        <!doctype html>
        <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width,initial-scale=1" />
          <title>Quantum Connect — Live App Stream (${Build.MANUFACTURER} ${Build.MODEL})</title>
          <style>
            body{margin:0;background:#0B0D14;color:#F3F6FF;font-family:system-ui,sans-serif;display:flex;gap:16px;min-height:100vh;padding:16px;box-sizing:border-box}
            .col{display:flex;flex-direction:column;align-items:center}
            .apps{width:300px;background:#171B2A;border-radius:20px;padding:14px;border:1px solid rgba(255,255,255,.1);overflow-y:auto;max-height:92vh}
            .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px}
            .app{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:8px;color:#fff;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:11px;text-align:center}
            .app:hover{background:rgba(99,102,241,.25);border-color:#6366F1}
            .app img{width:36px;height:36px;border-radius:10px}
            .stream{max-height:86vh;max-width:62vw;border-radius:22px;border:2px solid rgba(255,255,255,.15);box-shadow:0 24px 60px rgba(0,0,0,.6)}
            @media(max-width:780px){body{flex-direction:column}.apps{width:100%;max-height:36vh}.stream{max-width:94vw;max-height:55vh}}
          </style>
        </head>
        <body>
          <div class="col" style="flex:1">
            <img class="stream" src="/stream" alt="Live App Stream" />
          </div>
          <div class="apps">
            <strong>Apps on ${Build.MANUFACTURER} ${Build.MODEL}</strong>
            <div class="grid" id="grid">Loading apps...</div>
          </div>
          <script>
            fetch('/apps').then(r=>r.json()).then(d=>{
              const g=document.getElementById('grid');
              g.innerHTML='';
              (d.apps||[]).sort((a,b)=>a.name.localeCompare(b.name)).forEach(a=>{
                const b=document.createElement('button');
                b.className='app';
                b.innerHTML='<img src="/icon?pkg='+encodeURIComponent(a.packageName)+'" /><span>'+a.name.slice(0,14)+'</span>';
                b.onclick=()=>fetch('/launch?pkg='+encodeURIComponent(a.packageName),{method:'POST'});
                g.appendChild(b);
              });
            });
          </script>
        </body>
        </html>
    """.trimIndent()

    private fun stopStreaming() {
        running = false
        _isStreaming.value = false
        _streamUrl.value = ""
        try { serverSocket?.close() } catch (_: Exception) {}
        serverSocket = null
        try { virtualDisplay?.release() } catch (_: Exception) {}
        virtualDisplay = null
        try { imageReader?.close() } catch (_: Exception) {}
        imageReader = null
        try { mediaProjection?.stop() } catch (_: Exception) {}
        mediaProjection = null
        try { captureThread?.quitSafely() } catch (_: Exception) {}
        captureThread = null
        latestJpeg.set(null)
    }

    override fun onDestroy() {
        stopStreaming()
        clientPool.shutdownNow()
        super.onDestroy()
    }
}
