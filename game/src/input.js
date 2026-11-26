// input.js — keyboard + mouse. Satu objek state yang dibaca main.js tiap frame.
// Tidak ada dependensi DOM di luar listener; gampang diuji dan deterministik.
export function createInput() {
  const keys = new Set();
  const pressed = new Set(); // sekali tekan (edge), dikonsumsi tiap frame
  let mouseClicked = false;
  let mouseX = 0;
  let mouseY = 0;

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onMouseDown(e) {
    mouseClicked = true;
    mouseX = e.clientX;
    mouseY = e.clientY;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousedown', onMouseDown);

  return {
    // Aksi kontinu (ditahan).
    get throttleUp() {
      return keys.has('KeyW') || keys.has('ArrowUp');
    },
    get throttleDown() {
      return keys.has('KeyS') || keys.has('ArrowDown');
    },
    get bankLeft() {
      return keys.has('KeyA') || keys.has('ArrowLeft');
    },
    get bankRight() {
      return keys.has('KeyD') || keys.has('ArrowRight');
    },
    get pitchUp() {
      return keys.has('KeyI');
    },
    get pitchDown() {
      return keys.has('KeyK');
    },
    // Aksi sekali tekan — panggil sekali per frame, hasilnya terkonsumsi.
    consumePressed(code) {
      if (pressed.has(code)) {
        pressed.delete(code);
        return true;
      }
      return false;
    },
    consumeClick() {
      if (mouseClicked) {
        mouseClicked = false;
        return { x: mouseX, y: mouseY };
      }
      return null;
    },
    // Dipanggil akhir frame: buang edge yang tidak dikonsumsi.
    endFrame() {
      pressed.clear();
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
    },
  };
}
