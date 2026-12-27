package com.quantumconnect.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView

class QuantumAndroidJsBridge(
    private val onRequestStartHost: () -> Unit,
    private val onRequestStopHost: () -> Unit
) {
    @JavascriptInterface
    fun isAndroidApp(): Boolean = true

    @JavascriptInterface
    fun getDeviceModel(): String = "${Build.MANUFACTURER} ${Build.MODEL}"

    @JavascriptInterface
    fun isHosting(): Boolean = QuantumStreamService.isStreaming.value

    @JavascriptInterface
    fun getHostStreamUrl(): String = QuantumStreamService.streamUrl.value

    @JavascriptInterface
    fun startHostStream() {
        onRequestStartHost()
    }

    @JavascriptInterface
    fun stopHostStream() {
        onRequestStopHost()
    }
}

class MainActivity : ComponentActivity() {

    private var webViewRef: WebView? = null

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { _ -> }

    private val screenCaptureLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK && result.data != null) {
            val serviceIntent = Intent(this, QuantumStreamService::class.java).apply {
                action = QuantumStreamService.ACTION_START
                putExtra(QuantumStreamService.EXTRA_RESULT_CODE, result.resultCode)
                putExtra(QuantumStreamService.EXTRA_RESULT_DATA, result.data)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                startForegroundService(serviceIntent)
            } else {
                startService(serviceIntent)
            }
            Toast.makeText(
                this,
                "Now hosting this device's apps for your other devices!",
                Toast.LENGTH_SHORT
            ).show()
            notifyWebHostState()
        } else {
            Toast.makeText(this, "Screen capture permission canceled", Toast.LENGTH_SHORT).show()
        }
    }

    private fun notifyWebHostState() {
        val url = QuantumStreamService.streamUrl.value
        val streaming = QuantumStreamService.isStreaming.value
        val model = "${Build.MANUFACTURER} ${Build.MODEL}".replace("'", "")
        webViewRef?.post {
            webViewRef?.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('quantum-android-host-state', { detail: { streaming: $streaming, streamUrl: '$url', deviceModel: '$model' } }));",
                null
            )
        }
    }

    private fun requestStartLiveStream() {
        val mgr = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        screenCaptureLauncher.launch(mgr.createScreenCaptureIntent())
    }

    private fun stopLiveStream() {
        val stopIntent = Intent(this, QuantumStreamService::class.java).apply {
            action = QuantumStreamService.ACTION_STOP
        }
        startService(stopIntent)
        Toast.makeText(this, "Stopped hosting apps", Toast.LENGTH_SHORT).show()
        notifyWebHostState()
    }

    private fun copyText(label: String, text: String) {
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText(label, text))
        Toast.makeText(this, "Copied: $text", Toast.LENGTH_SHORT).show()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val perms = mutableListOf(
            Manifest.permission.CAMERA,
            Manifest.permission.RECORD_AUDIO
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            perms.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        permissionLauncher.launch(perms.toTypedArray())

        val initialUrl = intent?.getStringExtra("hub_url") ?: BuildConfig.QUANTUM_HUB_URL

        setContent {
            QuantumConnectAndroidApp(
                initialUrl = initialUrl,
                onAttachWebView = { wv -> webViewRef = wv },
                onStartStream = { requestStartLiveStream() },
                onStopStream = { stopLiveStream() },
                onCopyStreamUrl = { url -> copyText("Quantum Stream URL", url) },
                onOpenInBrowser = { url ->
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                },
                onOpenNotificationAccess = {
                    startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                },
                onHostStateChanged = { notifyWebHostState() }
            )
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun QuantumConnectAndroidApp(
    initialUrl: String,
    onAttachWebView: (WebView) -> Unit,
    onStartStream: () -> Unit,
    onStopStream: () -> Unit,
    onCopyStreamUrl: (String) -> Unit,
    onOpenInBrowser: (String) -> Unit,
    onOpenNotificationAccess: () -> Unit,
    onHostStateChanged: () -> Unit
) {
    var hubUrl by remember { mutableStateOf(initialUrl) }
    var editingUrl by remember { mutableStateOf(false) }
    var draftUrl by remember { mutableStateOf(initialUrl) }
    val recentCount by QuantumNotificationListener.recentNotificationCount.collectAsState()
    val isStreaming by QuantumStreamService.isStreaming.collectAsState()
    val streamUrl by QuantumStreamService.streamUrl.collectAsState()

    LaunchedEffect(isStreaming, streamUrl) {
        onHostStateChanged()
    }

    val obsidian = Color(0xFF0B0D14)
    val surface = Color(0xFF171B2A)
    val indigo = Color(0xFF6366F1)
    val emerald = Color(0xFF10B981)
    val rose = Color(0xFFE11D48)

    MaterialTheme(
        colorScheme = darkColorScheme(
            background = obsidian,
            surface = surface,
            primary = indigo
        )
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(obsidian)
                .statusBarsPadding()
        ) {
            // Native Hello UI Companion Header Bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(surface)
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Quantum Connect",
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp
                    )
                    Text(
                        text = if (isStreaming) "Hosting THIS device's apps" else "${Build.MODEL} · $recentCount alerts",
                        color = if (isStreaming) emerald else Color(0xFF98A2BD),
                        fontSize = 11.sp
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Button(
                        onClick = { if (isStreaming) onStopStream() else onStartStream() },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (isStreaming) rose else indigo
                        ),
                        shape = RoundedCornerShape(999.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = if (isStreaming) "Stop Hosting" else "Host My Apps",
                            fontSize = 11.sp,
                            color = Color.White
                        )
                    }
                    OutlinedButton(
                        onClick = onOpenNotificationAccess,
                        shape = RoundedCornerShape(999.dp),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Text("Notifs", fontSize = 11.sp)
                    }
                    OutlinedButton(
                        onClick = { editingUrl = !editingUrl },
                        shape = RoundedCornerShape(999.dp),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Text("Menu", fontSize = 11.sp)
                    }
                }
            }

            // Live Host URL Banner (use this address on your OTHER device — tablet/PC — to view this device's apps)
            if (isStreaming && streamUrl.isNotEmpty()) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFF0E2A22))
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Hosting THIS device's apps — connect from your OTHER device:",
                            color = Color(0xFFA7F3D0),
                            fontSize = 10.sp
                        )
                        Text(
                            text = streamUrl,
                            color = Color.White,
                            fontFamily = FontFamily.Monospace,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp
                        )
                    }
                    Button(
                        onClick = { onCopyStreamUrl(streamUrl) },
                        colors = ButtonDefaults.buttonColors(containerColor = emerald),
                        shape = RoundedCornerShape(999.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)
                    ) {
                        Text("Copy", fontSize = 11.sp, color = Color(0xFF052E16))
                    }
                }
            }

            if (editingUrl) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFF121623))
                        .padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        OutlinedTextField(
                            value = draftUrl,
                            onValueChange = { draftUrl = it },
                            singleLine = true,
                            modifier = Modifier.weight(1f),
                            label = { Text("Quantum Connect URL") }
                        )
                        Button(onClick = {
                            if (draftUrl.startsWith("https://") || draftUrl.startsWith("http://")) {
                                hubUrl = draftUrl
                                editingUrl = false
                            }
                        }) {
                            Text("Go")
                        }
                    }
                    OutlinedButton(
                        onClick = { onOpenInBrowser(hubUrl) },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Text("Open in Chrome (Recommended for Google Sign-In)", fontSize = 11.sp)
                    }
                }
            }

            // Full Quantum Connect Hub WebView (with MIXED_CONTENT_ALWAYS_ALLOW so Tablet APK can stream Phone's LAN video inline!)
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { ctx ->
                    WebView(ctx).apply {
                        settings.javaScriptEnabled = true
                        settings.domStorageEnabled = true
                        settings.mediaPlaybackRequiresUserGesture = false
                        settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
                        addJavascriptInterface(
                            QuantumAndroidJsBridge(
                                onRequestStartHost = onStartStream,
                                onRequestStopHost = onStopStream
                            ),
                            "quantumAndroid"
                        )
                        webViewClient = WebViewClient()
                        webChromeClient = object : WebChromeClient() {
                            override fun onPermissionRequest(request: PermissionRequest) {
                                request.grant(request.resources)
                            }
                        }
                        onAttachWebView(this)
                        loadUrl(hubUrl)
                    }
                },
                update = { view ->
                    if (view.url != hubUrl) {
                        view.loadUrl(hubUrl)
                    }
                }
            )
        }
    }
}
