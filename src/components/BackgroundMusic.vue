<script setup>
import { onMounted, ref } from 'vue'

defineProps({ visible: { type: Boolean, default: false } })

const audioRef = ref(null)
const isPlaying = ref(false)
const isMuted = ref(false)
const audioSrc = import.meta.env.BASE_URL + 'background%20music/' + encodeURIComponent('Tugon (The Wedding Version) - Project Romeo.mp3')

onMounted(() => {
  if (audioRef.value) audioRef.value.volume = 0.4
})

function playFromGesture() {
  const audio = audioRef.value
  if (!audio) return
  audio.play().catch(() => { isPlaying.value = false })
}

function togglePlayback() {
  if (audioRef.value?.paused) playFromGesture()
  else audioRef.value?.pause()
}

function toggleMute() {
  const audio = audioRef.value
  if (audio) audio.muted = !audio.muted
}

defineExpose({ playFromGesture })
</script>

<template>
  <audio
    ref="audioRef"
    :src="audioSrc"
    preload="metadata"
    loop
    @play="isPlaying = true"
    @pause="isPlaying = false"
    @volumechange="isMuted = $event.target.muted"
  ></audio>

  <div v-if="visible" class="music-controls" role="group" aria-label="Musika sa likuran">
    <span class="music-controls__note" aria-hidden="true">♫</span>
    <button type="button" :aria-label="isPlaying ? 'I-pause ang musika' : 'Patugtugin ang musika'" @click="togglePlayback">
      {{ isPlaying ? 'I-pause' : 'I-play' }}
    </button>
    <span class="music-controls__divider" aria-hidden="true"></span>
    <button type="button" :aria-label="isMuted ? 'I-unmute ang musika' : 'I-mute ang musika'" @click="toggleMute">
      {{ isMuted ? 'I-unmute' : 'I-mute' }}
    </button>
  </div>
</template>

<style scoped>
.music-controls {
  position: fixed;
  z-index: 900;
  right: max(1rem, env(safe-area-inset-right));
  bottom: max(1rem, env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  gap: .35rem;
  padding: .35rem .55rem;
  border: 1px solid rgba(174, 141, 103, .45);
  border-radius: 999px;
  background: rgba(255, 250, 245, .95);
  color: #284d67;
  box-shadow: 0 8px 28px rgba(16, 38, 52, .18);
  font-family: 'Manrope', sans-serif;
  font-size: .7rem;
}
.music-controls__note {
  padding: 0 .35rem;
  color: #a66d69;
  font-size: 1.2rem;
  line-height: 1;
}
.music-controls__divider {
  width: 1px;
  height: 1.1rem;
  background: rgba(40, 77, 103, .25);
}
.music-controls button {
  min-height: 40px;
  padding: .35rem .5rem;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  white-space: nowrap;
}
.music-controls button:hover { background: rgba(40, 77, 103, .08); }
.music-controls button:focus-visible { outline: 2px solid #a64248; outline-offset: 2px; }
@media (max-width: 390px) {
  .music-controls { right: .65rem; bottom: .65rem; }
}
</style>
