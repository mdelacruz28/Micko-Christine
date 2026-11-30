<template>
  <section
    ref="introRef"
    class="intro-screen"
    aria-label="Wedding invitation introduction"
  >
    <div class="intro-screen__background" aria-hidden="true">
      <img class="intro-background-image" :src="backgroundUrl" alt="" />
      <div class="intro-frame"></div>
    </div>
    <div class="intro-scroll">
      <div class="intro-content">
        <h1 class="intro-names intro-sr-only">
          Micko &amp; Christine — January 17, 2027
        </h1>
        <div
          ref="artRef"
          class="intro-art"
          data-wedding-intro
          data-intro-viewbox="400 160 736 680"
        >
          <img
            :src="artworkUrl"
            width="1536"
            height="1024"
            fetchpriority="high"
            decoding="async"
            alt="Gold M and C monogram, Micko and Christine, January 17, 2027, surrounded by cream and blue flowers."
          />
        </div>
        <button
          class="intro-button"
          type="button"
          :disabled="isOpening"
          @click="openInvitation"
        >
          <span>{{
            isOpening ? "BUKSAN ANG IMBITASYON" : "BUKSAN ANG IMBITASYON"
          }}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import { mountWeddingIntro } from "../utils/weddingIntro";

const emit = defineEmits(["opening", "opened"]);
const introRef = ref(null);
const artRef = ref(null);
const isOpening = ref(false);
const artworkUrl =
  import.meta.env.BASE_URL + "images/intro/monogram-gold-cutout.png";
const backgroundUrl = import.meta.env.BASE_URL + "images/details/bellamp.png";
let entrance;
let motionQuery;
let openingAnimation;
let restoreScroll;
let opened = false;
let disposed = false;

function lockScroll() {
  const root = document.documentElement;
  const body = document.body;
  const alreadyLocked = root.classList.contains("invitation-locked");
  const position = { x: window.scrollX, y: window.scrollY };
  const previous = {};
  for (const key of ["position", "top", "left", "right", "width"])
    previous[key] = body.style[key];
  root.classList.add("invitation-locked");
  Object.assign(body.style, {
    position: "fixed",
    top: -position.y + "px",
    left: "0",
    right: "0",
    width: "100%",
  });
  restoreScroll = () => {
    if (!alreadyLocked) root.classList.remove("invitation-locked");
    Object.assign(body.style, previous);
    window.scrollTo({ left: position.x, top: position.y, behavior: "instant" });
    restoreScroll = null;
  };
}
function finishOpening() {
  if (opened || disposed) return;
  opened = true;
  restoreScroll?.();
  emit("opened");
}
function onMotionChange(event) {
  if (event.matches && isOpening.value) {
    openingAnimation?.cancel();
    finishOpening();
  }
}
function openInvitation() {
  if (isOpening.value || disposed) return;
  isOpening.value = true;
  emit("opening");
  entrance?.finish();
  if (motionQuery?.matches || !introRef.value?.animate) {
    finishOpening();
    return;
  }
  openingAnimation = introRef.value.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 450,
    easing: "ease-in-out",
    fill: "forwards",
    iterations: 1,
  });
  openingAnimation.finished.then(finishOpening).catch(() => {
    if (!disposed) finishOpening();
  });
}
onMounted(() => {
  lockScroll();
  motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  motionQuery.addEventListener("change", onMotionChange);
  entrance = mountWeddingIntro(artRef.value);
});
onBeforeUnmount(() => {
  disposed = true;
  entrance?.destroy();
  openingAnimation?.cancel();
  motionQuery?.removeEventListener("change", onMotionChange);
  restoreScroll?.();
});
</script>

<style scoped>
.intro-screen {
  position: fixed;
  inset: 0;
  z-index: 1000;
  height: 100dvh;
  overflow: hidden;
  isolation: isolate;
  background: #fbf1df;
  color: #76501f;
}
.intro-screen__background {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  overflow: hidden;
}
.intro-background-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  filter: blur(3px) brightness(0.85);
  transform: scale(1.05);
}
.intro-frame {
  position: absolute;
  inset: clamp(17px, 3.5vmin, 45px) clamp(7px, 1.5vmin, 20px);
  border: 3px double #aa7c31;
  border-radius: 4px;
  opacity: 0.85;
}

.intro-scroll {
  height: 100%;
  width: 100%;
  display: grid;
  place-items: safe center;
  overflow: auto;
  overscroll-behavior: contain;
  padding: max(24px, env(safe-area-inset-top))
    max(12px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom))
    max(12px, env(safe-area-inset-left));
  box-sizing: border-box;
}
.intro-content {
  width: 100%;
  margin: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.intro-art {
  position: relative;
  flex: 0 0 auto;
  width: min(96vw, calc((100svh - 150px) * 736 / 680), 740px);
  max-width: 100%;
  aspect-ratio: 736 / 680;
  overflow: hidden;
  mask-image: radial-gradient(
    ellipse closest-side at center,
    #000 90%,
    transparent 100%
  );
  -webkit-mask-image: radial-gradient(
    ellipse closest-side at center,
    #000 90%,
    transparent 100%
  );
}
.intro-art::before {
  content: "";
  position: absolute;
  inset: 4% 3%;
  border-radius: 50%;
  background: radial-gradient(
    ellipse at center,
    rgba(255, 250, 236, 0.55) 0%,
    rgba(255, 250, 236, 0.43) 43%,
    rgba(255, 250, 236, 0.16) 64%,
    rgba(255, 250, 236, 0) 77%
  );
  pointer-events: none;
}
.intro-art > img {
  position: absolute;
  display: block;
  max-width: none;
  width: 208.695652%;
  height: 150.588235%;
  left: -54.347826%;
  top: -23.529412%;
  filter: drop-shadow(0 1px 1px rgba(58, 35, 10, 0.36));
}
.intro-art :deep(> svg) {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
}
.intro-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
  min-height: 48px;
  max-width: 100%;
  margin-top: 12px;
  padding: 12px 24px;
  border: 1px solid #ac803c;
  background: #fff8e9ed;
  color: #78501e;
  font:
    500 0.7rem/1.5 Manrope,
    sans-serif;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  cursor: pointer;
}
.intro-button:hover:not(:disabled) {
  background: #f4e5c8;
}
.intro-button:focus-visible {
  outline: 2px solid #78501e;
  outline-offset: 5px;
}
.intro-button:disabled {
  cursor: wait;
}
.intro-button svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  flex: 0 0 auto;
}
.intro-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
@media (max-width: 620px) {
  .intro-button {
    letter-spacing: 0.08em;
    padding-inline: 18px;
  }
}
@media (max-height: 500px) and (min-aspect-ratio: 1/1) {
  .intro-content {
    flex-direction: row;
    justify-content: center;
    gap: clamp(12px, 4vw, 48px);
  }
  .intro-art {
    width: min(50vw, calc((100svh - 52px) * 736 / 680));
  }
  .intro-button {
    margin-top: 0;
    max-width: 42vw;
  }
}
</style>

<style>
html.invitation-locked,
html.invitation-locked body {
  overflow: hidden;
}
</style>
