<script setup>
import { nextTick, onBeforeUnmount, ref } from 'vue'
import SharedPageBackground from './components/SharedPageBackground.vue'
import SectionDivider from './components/SectionDivider.vue'
import IntroScreen from './components/IntroScreen.vue'
import HeroSection from './components/HeroSection.vue'
import OurStory from './components/OurStory.vue'
import WeddingDetails from './components/WeddingDetails.vue'
import WeddingTimeline from './components/WeddingTimeline.vue'
// import EntourageSection from './components/EntourageSection.vue'
import FAQSection from './components/FAQSection.vue'
import RSVPSection from './components/RSVPSection.vue'
import ClosingSection from './components/ClosingSection.vue'
import DressCodeSection from './components/DressCodeSection.vue'
import BackgroundMusic from './components/BackgroundMusic.vue'

const invitationOpened = ref(false)
const mainRef = ref(null)
const musicRef = ref(null)
let openingFrame
let disposed = false
const handleInvitationOpening = () => musicRef.value?.playFromGesture()
const handleInvitationOpened = async () => {
  if (invitationOpened.value) return
  invitationOpened.value = true
  await nextTick()
  if (disposed) return
  openingFrame = requestAnimationFrame(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    mainRef.value?.querySelector('#hero-title')?.focus({ preventScroll: true })
  })
}
onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(openingFrame)
})
</script>

<template>
  <IntroScreen
    v-if="!invitationOpened"
    @opening="handleInvitationOpening"
    @opened="handleInvitationOpened"
  />

  <main v-else ref="mainRef" class="site-shell">
    <SharedPageBackground />
    
    <HeroSection />
    <SectionDivider dark />
    <OurStory />
    <SectionDivider />
    <WeddingDetails />
    <SectionDivider />
    <WeddingTimeline />
    <SectionDivider />
    <!-- <EntourageSection /> -->
    <DressCodeSection />
    <SectionDivider />
    <!-- <GallerySection /> -->
    <FAQSection />
    <SectionDivider />
    <RSVPSection />
    <ClosingSection />
  </main>

  <BackgroundMusic ref="musicRef" :visible="invitationOpened" />
</template>

<style scoped>
.site-shell {
  animation: invitation-fade-in 1s ease-out both;
}

@keyframes invitation-fade-in {
  from { opacity: 0; }
  to { opacity: 1; }
}
</style>
