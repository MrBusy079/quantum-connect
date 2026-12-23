package com.quantumconnect.app

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity

class QuantumShareReceiverActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        if (intent?.action == Intent.ACTION_SEND) {
            val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT)
            val encoded = Uri.encode(sharedText ?: "")
            val targetUrl = if (encoded.isNotEmpty()) {
                "${BuildConfig.QUANTUM_HUB_URL}/?sharedText=$encoded"
            } else {
                BuildConfig.QUANTUM_HUB_URL
            }

            Toast.makeText(this, "Opening Quantum Connect Share Hub...", Toast.LENGTH_SHORT).show()
            val launch = Intent(this, MainActivity::class.java).apply {
                putExtra("hub_url", targetUrl)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            }
            startActivity(launch)
        }
        finish()
    }
}
