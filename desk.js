const $ = (q) => document.querySelector(q),
  all = (q) => [...document.querySelectorAll(q)];
const panels = all("main section"),
  compact = matchMedia("(max-width:900px),(max-height:650px)");
let night = false;
paint($("canvas"), night);
$("#scene").onclick = () => {
  night = !night;
  paint($("canvas"), night);
  $("#scene").innerHTML = night
    ? '<img src="icons/moon.svg" alt="">Blue hour'
    : '<img src="icons/sun.svg" alt="">Amber dusk';
};
function tick() {
  const now = new Date();
  all("time").forEach(
    (el) =>
      (el.textContent = now.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      })),
  );
  all(".day").forEach(
    (el) =>
      (el.textContent = now.toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      })),
  );
}
$("#date").className = "day";
tick();
setInterval(tick, 1000);
const note = $("textarea");
try {
  note.value = localStorage.getItem("orbit-note") || "";
} catch {
  $("#saved").textContent = "Session only";
}
note.oninput = () => {
  try {
    localStorage.setItem("orbit-note", note.value);
  } catch {
    $("#saved").textContent = "Session only";
  }
};
function reset() {
  panels.forEach((el) => {
    el.removeAttribute("style");
    el.hidden = false;
  });
  all("nav button").forEach((b) => b.setAttribute("aria-pressed", true));
}
$("#reset").onclick = reset;
compact.onchange = reset;
panels.forEach((el) => {
  const bar = el.querySelector("h2"),
    label = bar.textContent,
    button = document.createElement("button");
  button.title = label;
  button.append(bar.firstElementChild.cloneNode());
  button.setAttribute("aria-label", label);
  $("nav").append(button);
  function toggle() {
    el.hidden = !el.hidden;
    button.setAttribute("aria-pressed", !el.hidden);
    if (!el.hidden && compact.matches) el.scrollIntoView({ block: "center" });
  }
  button.onclick = toggle;
  bar.insertAdjacentHTML(
    "beforeend",
    '<button title="Resize ' +
      label +
      '"><img src="icons/maximize-2.svg" alt="Resize"></button><button title="Hide ' +
      label +
      '"><img src="icons/x.svg" alt="Hide"></button>',
  );
  const [size, hide] = bar.querySelectorAll("button");
  hide.onclick = toggle;
  function scale(n) {
    el.style.setProperty("--scale", Math.min(1.3, Math.max(0.7, n)));
  }
  size.onclick = () => {
    if (compact.matches) {
      el.style.width = el.style.width ? "" : "80vw";
    } else scale(el.style.getPropertyValue("--scale") === "1.2" ? 1 : 1.2);
  };
  bar.onwheel = (e) => {
    if (!compact.matches) {
      e.preventDefault();
      scale(
        Number(el.style.getPropertyValue("--scale") || 1) -
          Math.sign(e.deltaY) * 0.1,
      );
    }
  };
  let drag;
  bar.onpointerdown = (e) => {
    if (compact.matches || e.target.closest("button")) return;
    drag = [e.clientX - el.offsetLeft, e.clientY - el.offsetTop];
    bar.setPointerCapture(e.pointerId);
  };
  el.onpointerdown = () => {
    panels
      .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
      .forEach((p, i) => (p.style.zIndex = i + 1));
    el.style.zIndex = 4;
  };
  bar.onpointermove = (e) => {
    if (!drag) return;
    el.style.left =
      Math.max(0, Math.min(innerWidth - el.offsetWidth, e.clientX - drag[0])) +
      "px";
    el.style.top =
      Math.max(
        0,
        Math.min(innerHeight - el.offsetHeight, e.clientY - drag[1]),
      ) + "px";
  };
  bar.onlostpointercapture = () => (drag = null);
});
reset();
for (let i = 0; i < 55; i++) {
  const line = document.createElement("i");
  line.style.height =
    8 + Math.abs(Math.sin(i * 0.27) * Math.cos(i * 0.082)) * 58 + "px";
  line.style.animationDelay = -i * 0.17 + "s";
  $("#wave").append(line);
}
let ctx, gain;
const volume = $("input");
volume.oninput = () => {
  if (gain)
    gain.gain.setTargetAtTime(volume.value * 0.0006, ctx.currentTime, 0.05);
};
$("#play").onclick = async () => {
  if (!ctx) {
    ctx = new AudioContext();
    gain = ctx.createGain();
    gain.connect(ctx.destination);
    volume.oninput();
    for (const hz of [110, 164.81, 220.3, 277.18, 329.4]) {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz;
      osc.connect(gain);
      osc.start();
    }
    await ctx.resume();
  } else if (ctx.state === "running") await ctx.suspend();
  else await ctx.resume();
  const running = ctx.state === "running";
  $("#wave").classList.toggle("playing", running);
  $("#play").textContent = running ? "Pause" : "Play drift";
};
function exit() {
  all(".eye").forEach((e) => e.remove());
  document.body.classList.remove("split");
  $("#return").hidden = true;
}
$("#split").onclick = () => {
  const bg = $("canvas").toDataURL("image/jpeg", 0.9);
  const open = panels.filter((el) => !el.hidden);
  if (!open.length) {
    reset();
    open.push(...panels);
  }
  for (const side of [-1, 1]) {
    const eye = document.createElement("aside");
    eye.className = "eye";
    eye.setAttribute("inert", "");
    eye.style[side === 1 ? "right" : "left"] = "0";
    eye.style.background = "center/cover url(" + bg + ")";
    open.forEach((el, i) => {
      const clone = el.cloneNode(true),
        w = el.offsetWidth,
        h = el.offsetHeight;
      const factor = Math.min(
        (innerWidth * 0.42) / w,
        (innerHeight * 0.78) / open.length / h,
      );
      clone.style.cssText =
        "width:" +
        w +
        "px;left:" +
        ((innerWidth * 0.5 - w * factor) / 2 - side * (i + 1) * 1.5) +
        "px;top:" +
        (innerHeight * (0.06 + (0.8 * (i + 0.5)) / open.length) -
          (h * factor) / 2) +
        "px;transform:scale(" +
        factor +
        ")";
      clone.querySelectorAll("button").forEach((b) => (b.disabled = true));
      clone.removeAttribute("id");
      clone.querySelectorAll("[id]").forEach((n) => {
        n.classList.add(n.id);
        n.removeAttribute("id");
      });
      eye.append(clone);
    });
    document.body.append(eye);
  }
  document.body.classList.add("split");
  $("#return").hidden = false;
};
$("#return").onclick = exit;
window.onkeydown = (e) => {
  if (e.key === "Escape") exit();
};
window.onresize = () => {
  if (document.body.classList.contains("split")) exit();
};
if ("serviceWorker" in navigator && location.protocol !== "file:")
  navigator.serviceWorker.register("./sw.js");
