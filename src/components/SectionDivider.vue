<template>
  <div class="section-divider" :class="{ 'section-divider--dark': dark }" aria-hidden="true">
    <div class="section-divider__ornament"><span></span><i></i><span></span></div>
  </div>
</template>

<script setup>
defineProps({ dark: { type: Boolean, default: false } })
</script>

<style scoped>
.section-divider {
  position: relative;
  z-index: 2;
  height: 0;
  pointer-events: none;
}

.section-divider__ornament {
  position: absolute;
  top: 0;
  left: 50%;
  width: min(210px, 65vw);
  display: flex;
  align-items: center;
  gap: 0.7rem;
  transform: translate(-50%, -50%);
}

.section-divider__ornament span {
  flex: 1;
  height: 1px;
  background: rgba(120, 97, 75, 0.42);
}

.section-divider__ornament i {
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  border: 1px solid #e8a078;
  transform: rotate(45deg);
}

.section-divider--dark .section-divider__ornament span {
  background: rgba(255, 250, 245, 0.65);
}

.section-divider--dark .section-divider__ornament i {
  border-color: #efb49f;
}
</style>
