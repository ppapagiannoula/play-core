package com.playcore.companion

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.playcore.companion.ui.CompanionRoot
import com.playcore.companion.ui.CompanionTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { CompanionTheme { CompanionRoot() } }
    }

    override fun onStart() {
        super.onStart()
        (application as CompanionApp).link.resume()
    }

    // No background remote control: the socket closes when the app is not visible.
    override fun onStop() {
        if (!isChangingConfigurations) (application as CompanionApp).link.suspendLink()
        super.onStop()
    }
}
