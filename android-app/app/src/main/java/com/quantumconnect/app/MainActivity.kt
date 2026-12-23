package com.quantumconnect.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView

class MainActivity : ComponentActivity() {

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { _ -> }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        permissionLauncher.launch(
            arrayOf(
                Manifest.permission.CAMERA,
                Manifest.permission.RECORD_AUDIO
            )
        )

        val initialUrl = intent?.getStringExtra("hub_url") ?: BuildConfig.QUANTUM_HUB_URL

        setContent {
            QuantumConnectAndroidApp(
                initialUrl = initialUrl,
                onOpenNotificationAccess = {
                    startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                }
            )
        }
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun QuantumConnectAndroidApp(
    initialUrl: String,
    onOpenNotificationAccess: () -> Unit
) {
    var hubUrl by remember { mutableStateOf(initialUrl) }
    var editingUrl by remember { mutableStateOf(false) }
    var draftUrl by remember { mutableStateOf(initialUrl) }
    val recentCount by QuantumNotificationListener.recentNotificationCount.collectAsState()

    val obsidian = Color(0xFF0B0D14)
    val surface = Color(0xFF171B2A)
    val indigo = Color(0xFF6366F1)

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
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Text(
                        text = "Quantum Connect",
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        fontSize = 16.sp
                    )
                    Text(
                        text = "Android Companion · $recentCount alerts captured",
                        color = Color(0xFF98A2BD),
                        fontSize = 11.sp
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(
                        onClick = onOpenNotificationAccess,
                        shape = RoundedCornerShape(999.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)
                    ) {
                        Text("Notif Sync", fontSize = 11.sp)
                    }
                    Button(
                        onClick = { editingUrl = !editingUrl },
                        shape = RoundedCornerShape(999.dp),
                        contentPadding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)
                    ) {
                        Text("Hub URL", fontSize = 11.sp)
                    }
                }
            }

            if (editingUrl) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(Color(0xFF121623))
                        .padding(10.dp),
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
            }

            // Full Quantum Connect WebRTC + Sync Hub WebView
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { ctx ->
                    WebView(ctx).apply {
                        settings.javaScriptEnabled = true
                        settings.domStorageEnabled = true
                        settings.mediaPlaybackRequiresUserGesture = false
                        webViewClient = WebViewClient()
                        webChromeClient = object : WebChromeClient() {
                            override fun onPermissionRequest(request: PermissionRequest) {
                                request.grant(request.resources)
                            }
                        }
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
