// Seeded ridgelines keep the same terrain when the viewport changes.
function paint(canvas, night) {
  const w = (canvas.width = 1920),
    h = (canvas.height = 1200),
    c = canvas.getContext("2d");
  let seed = 317;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const sky = c.createLinearGradient(0, 0, 0, 900);
  const tones = night
    ? ["#060d29", "#27366a", "#749fc2", "#debbcc"]
    : ["#332c58", "#92618b", "#ff977b", "#ffda91"];
  tones.forEach((v, i) => sky.addColorStop(i / 3, v));
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 1200; i++) {
    const x = rand() * w,
      y = rand() * 650;
    c.fillStyle = "rgba(255,255,255," + rand() * (1 - y / 650) + ")";
    c.fillRect(x, y, 2, 2);
  }
  const glow = c.createRadialGradient(960, 510, 84, 960, 510, 520);
  glow.addColorStop(0, night ? "#c3dfff66" : "#ffce87bf");
  glow.addColorStop(1, "#ffffff00");
  c.fillStyle = glow;
  c.fillRect(0, 0, w, h);
  c.fillStyle = night ? "#e4faff" : "#fff2c4";
  c.beginPath();
  c.arc(960, 510, 94, 0, Math.PI * 2);
  c.fill();
  const palette = night
    ? ["#627aab", "#475689", "#313f74", "#242d58", "#151d3d", "#080f26"]
    : ["#db807c", "#b15e75", "#834469", "#593459", "#372444", "#1a1730"];
  palette.forEach((tone, k) => {
    let ridge = new Float32Array(w);
    for (let span = 512; span >= 2; span /= 2) {
      let a = rand(),
        b = rand();
      for (let x = 0; x < w; x++) {
        if (x % span === 0) {
          a = b;
          b = rand();
        }
        ridge[x] +=
          (a + (b - a) * ((x % span) / span) - 0.5) *
          Math.pow(span, 0.82) *
          1.6;
      }
    }
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x < w; x++) {
      let y = 735 + k * 84 - Math.abs(x - 960) * 0.23 + ridge[x];
      c.lineTo(x, y);
      if (k > 2 && rand() < 0.36) {
        const size = rand() * (k - 2) * 14;
        c.lineTo(x + 2, y - size);
        c.lineTo(x + 5, y);
      }
    }
    c.lineTo(w, h);
    c.fillStyle = tone;
    c.fill();
  });
  const pixels = c.getImageData(0, 0, w, h);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const n = (rand() - 0.5) * 12;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += n;
  }
  c.putImageData(pixels, 0, 0);
}
