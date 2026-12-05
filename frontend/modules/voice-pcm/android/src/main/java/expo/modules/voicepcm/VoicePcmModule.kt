package expo.modules.voicepcm

import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class VoicePcmModule : Module() {
  @Volatile private var recording: AudioRecord? = null

  private var clip: String? = null

  @Synchronized private fun stop(id: String? = null) {
    if (id != null && clip != id) return
    val mic = recording ?: return
    recording = null
    clip = null
    runCatching { mic.stop() }
  }

  @Synchronized private fun start(id: String) {
    check(recording == null)
    val channel = AudioFormat.CHANNEL_IN_MONO
    val format = AudioFormat.ENCODING_PCM_16BIT
    val size = AudioRecord.getMinBufferSize(16000, channel, format)
    require(size > 0)
    val mic = AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, 16000, channel, format, maxOf(size, 3840))
    try {
      mic.startRecording()
      check(mic.recordingState == AudioRecord.RECORDSTATE_RECORDING)
    } catch (e: Exception) {
      mic.release()
      throw e
    }
    clip = id
    recording = mic
    Thread {
      val frame = ByteArray(1280)
      var total = 0
      try {
        while (recording === mic && total < 960000) {
          val n = mic.read(frame, 0, frame.size)
          if (n <= 0) break
          sendEvent("frame", mapOf("id" to id, "pcm" to Base64.encodeToString(frame, 0, n, Base64.NO_WRAP)))
          total += n
        }
      } finally {
        synchronized(this) {
          if (recording === mic) stop()
          mic.release()
        }
        sendEvent("ended", mapOf("id" to id))
      }
    }.start()
  }

  override fun definition() = ModuleDefinition {
    Name("VoicePcm")
    Events("frame", "ended")
    AsyncFunction("start") { id: String -> start(id) }
    Function("stop") { id: String -> stop(id) }
    OnActivityEntersBackground { stop() }
    OnDestroy { stop() }
  }
}
