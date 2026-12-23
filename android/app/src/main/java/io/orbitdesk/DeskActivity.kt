package io.orbitdesk

import android.Manifest
import android.app.Activity
import android.content.pm.PackageManager
import android.graphics.*
import android.opengl.GLES20.*
import android.opengl.GLES11Ext.GL_TEXTURE_EXTERNAL_OES
import android.opengl.GLSurfaceView
import android.opengl.GLUtils
import android.opengl.Matrix
import android.os.Bundle
import android.view.MotionEvent
import android.widget.*
import com.google.ar.core.*
import java.nio.*
import java.text.SimpleDateFormat
import java.util.*
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10

class DeskActivity : Activity(), GLSurfaceView.Renderer {
    private lateinit var screen: GLSurfaceView
    private lateinit var guide: TextView
    private var session: Session? = null
    private var anchor: Anchor? = null
    private var installRequested = false
    private var permissionRequested = false
    private var running = false
    private var width = 1
    private var height = 1
    private val textures = IntArray(2)
    private var background = 0
    private var card = 0
    private var stamp = ""
    private var message = ""
    @Volatile private var tap: Pair<Float, Float>? = null
    private val quad = buffer(-1f,-1f, 1f,-1f, -1f,1f, 1f,1f)
    private val uv = buffer(0f,1f, 1f,1f, 0f,0f, 1f,0f)
    private val cameraUV = buffer(*FloatArray(8))
    private val identity = FloatArray(16).apply { Matrix.setIdentityM(this,0) }
    private val projection = FloatArray(16)
    private val view = FloatArray(16)
    private val model = FloatArray(16)
    private val mv = FloatArray(16)
    private val mvp = FloatArray(16)
    private val format = SimpleDateFormat("HH:mm", Locale.getDefault())

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        screen = GLSurfaceView(this).apply {
            setEGLContextClientVersion(2)
            preserveEGLContextOnPause = true
            setRenderer(this@DeskActivity)
            setOnTouchListener { _, event ->
                if (event.action == MotionEvent.ACTION_UP) tap = event.x to event.y
                true
            }
        }
        guide = TextView(this).apply {
            setTextColor(Color.WHITE)
            setBackgroundColor(0xAA151829.toInt())
            setPadding(40,100,40,36)
            textSize = 17f
        }
        setContentView(FrameLayout(this).apply {
            addView(screen)
            addView(guide, -1, -2)
        })
    }

    private fun status(value: String) {
        if (value == message) return
        message = value
        runOnUiThread { guide.text = value }
    }

    override fun onResume() {
        super.onResume()
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            if (!permissionRequested) {
                permissionRequested = true
                requestPermissions(arrayOf(Manifest.permission.CAMERA), 7)
            } else status("Enable camera permission in Settings to use AR.")
            return
        }
        try {
            if (session == null) {
                if (ArCoreApk.getInstance().requestInstall(this,!installRequested) == ArCoreApk.InstallStatus.INSTALL_REQUESTED) {
                    installRequested = true
                    return
                }
                session = Session(this)
            }
            session?.resume()
            running = true
            screen.onResume()
        } catch (e: Exception) {
            status("Could not start AR. Check Google Play Services for AR and camera access.")
        }
    }

    override fun onPause() {
        if (running) {
            screen.onPause()
            session?.pause()
            running = false
        }
        super.onPause()
    }

    override fun onDestroy() {
        anchor?.detach()
        session?.close()
        super.onDestroy()
    }

    private fun buffer(vararg values: Float): FloatBuffer =
        ByteBuffer.allocateDirect(values.size*4).order(ByteOrder.nativeOrder()).asFloatBuffer().apply {
            put(values)
            rewind()
        }

    private fun program(external: Boolean): Int {
        val preamble = if (external) "#extension GL_OES_EGL_image_external : require\n" else ""
        val type = if (external) "samplerExternalOES" else "sampler2D"
        val id = glCreateProgram()
        fun attach(kind: Int, code: String) {
            val shader = glCreateShader(kind)
            glShaderSource(shader,code)
            glCompileShader(shader)
            glAttachShader(id,shader)
            glDeleteShader(shader)
        }
        attach(GL_VERTEX_SHADER,"attribute vec2 vertex, tex; uniform mat4 m; varying vec2 uv; void main(){uv=tex;gl_Position=m*vec4(vertex,0.,1.);}")
        attach(GL_FRAGMENT_SHADER,preamble+"precision mediump float; varying vec2 uv; uniform $type image; void main(){gl_FragColor=texture2D(image,uv);}")
        glLinkProgram(id)
        val linked = IntArray(1)
        glGetProgramiv(id,GL_LINK_STATUS,linked,0)
        check(linked[0] != 0) { glGetProgramInfoLog(id) }
        return id
    }

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        glGenTextures(2,textures,0)
        for ((i,target) in listOf(GL_TEXTURE_EXTERNAL_OES,GL_TEXTURE_2D).withIndex()) {
            glBindTexture(target,textures[i])
            glTexParameteri(target,GL_TEXTURE_MIN_FILTER,GL_LINEAR)
            glTexParameteri(target,GL_TEXTURE_MAG_FILTER,GL_LINEAR)
            glTexParameteri(target,GL_TEXTURE_WRAP_S,GL_CLAMP_TO_EDGE)
            glTexParameteri(target,GL_TEXTURE_WRAP_T,GL_CLAMP_TO_EDGE)
        }
        background = program(true)
        card = program(false)
        stamp = ""
    }

    override fun onSurfaceChanged(gl: GL10?, w: Int, h: Int) {
        width=w
        height=h
        glViewport(0,0,w,h)
    }

    private fun draw(program: Int, coords: FloatBuffer, matrix: FloatArray) {
        glUseProgram(program)
        fun attribute(name: String, data: FloatBuffer) {
            val index = glGetAttribLocation(program,name)
            data.position(0)
            glEnableVertexAttribArray(index)
            glVertexAttribPointer(index,2,GL_FLOAT,false,0,data)
        }
        attribute("vertex",quad)
        attribute("tex",coords)
        glUniformMatrix4fv(glGetUniformLocation(program,"m"),1,false,matrix,0)
        glDrawArrays(GL_TRIANGLE_STRIP,0,4)
    }

    private fun clock() {
        val now = format.format(Date())
        if (now == stamp) return
        stamp = now
        val image = Bitmap.createBitmap(768,384,Bitmap.Config.ARGB_8888)
        val c = Canvas(image)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        paint.color = Color.rgb(27,34,51)
        c.drawRoundRect(0f,0f,768f,384f,48f,48f,paint)
        paint.color = Color.rgb(255,215,173)
        paint.textSize = 42f
        c.drawText("OrbitDesk   /   Local time",54f,90f,paint)
        paint.textSize = 206f
        paint.color = Color.WHITE
        c.drawText(now,54f,300f,paint)
        GLUtils.texImage2D(GL_TEXTURE_2D,0,image,0)
        image.recycle()
    }

    @Suppress("DEPRECATION")
    override fun onDrawFrame(gl: GL10?) {
        val s = session ?: return
        s.setDisplayGeometry(windowManager.defaultDisplay.rotation,width,height)
        s.setCameraTextureName(textures[0])
        val frame = try { s.update() } catch (e: Exception) {
            status("Camera interrupted. Reopen OrbitDesk AR.")
            return
        }
        frame.transformCoordinates2d(Coordinates2d.OPENGL_NORMALIZED_DEVICE_COORDINATES, quad, Coordinates2d.TEXTURE_NORMALIZED,cameraUV)
        glBindTexture(GL_TEXTURE_EXTERNAL_OES,textures[0])
        draw(background,cameraUV,identity)
        val camera = frame.camera
        if (camera.trackingState != TrackingState.TRACKING) {
            status("Move slowly to scan a well-lit surface.")
            return
        }
        tap?.let { (x,y) ->
            tap = null
            val hit = frame.hitTest(x,y).firstOrNull {
                val plane = it.trackable as? Plane
                plane != null && plane.isPoseInPolygon(it.hitPose)
            }
            if (hit != null) {
                anchor?.detach()
                anchor = hit.createAnchor()
            }
        }
        val point = anchor
        if (point == null || point.trackingState != TrackingState.TRACKING) {
            status("Tap a detected table, floor or wall to place the clock.")
            return
        }
        status("Clock anchored · Tap another surface to move it.")
        camera.getProjectionMatrix(projection,0,.05f,100f)
        camera.getViewMatrix(view,0)
        Pose(point.pose.translation,camera.pose.rotationQuaternion).toMatrix(model,0)
        Matrix.scaleM(model,0,.24f,.12f,1f)
        Matrix.multiplyMM(mv,0,view,0,model,0)
        Matrix.multiplyMM(mvp,0,projection,0,mv,0)
        glBindTexture(GL_TEXTURE_2D,textures[1])
        clock()
        glEnable(GL_BLEND)
        glBlendFunc(GL_ONE,GL_ONE_MINUS_SRC_ALPHA)
        draw(card,uv,mvp)
        glDisable(GL_BLEND)
    }
}
