import React, { useEffect, useRef } from "react";
export function Landscape({ theme = 0 }) {
  const ref = useRef();
  useEffect(() => {
    let c = ref.current.getContext("2d"),
      n = 320;
    let seed = 217 + theme;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let sky = c.createLinearGradient(0, 0, 0, 240);
    sky.addColorStop(0, ["#f39761", "#799dc4", "#d17f80"][theme % 3]);
    sky.addColorStop(0.8, "#ffdea2");
    c.fillStyle = sky;
    c.fillRect(0, 0, n, n);
    c.fillStyle = "#ffefbc";
    c.beginPath();
    c.arc(198, 118, 63, 0, 7);
    c.fill();
    ["#dc8763", "#bd6757", "#745370", "#283f63", "#0a2645"].forEach(
      (col, j) => {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(0, n);
        for (let i = 0; i <= n; i++) {
          let h =
            121 +
            j * 28 +
            31 * Math.sin(i / 77 + j * 1.72 + theme) +
            12 * Math.cos(i / 36 + j * 2) +
            4 * Math.cos(i / 9 + j) +
            2 * rand();
          if (j >= 3) h += rand() * 14;
          c.lineTo(i, h);
        }
        c.lineTo(n, n);
        c.fill();
      },
    );
    for (let i = 0; i < 60; i++) {
      let x = rand() * 350 - 10,
        y = 310 - rand() * 45 - 40 * Math.cos(x / 62),
        height = 15 + rand() * 55;
      c.fillStyle = "#071f35";
      c.beginPath();
      c.moveTo(x, y - height);
      for (let k = 0; k < 15; k++) {
        let v = (k * height) / 15;
        c.lineTo(x + v * 0.14 * rand(), y - height + v);
      }
      c.lineTo(x + 3, n);
      c.lineTo(x - 3, n);
      for (let k = 15; k > 0; k--) {
        let v = (k * height) / 15;
        c.lineTo(x - v * 0.15 * rand(), y - height + v);
      }
      c.fill();
    }
    let img = c.getImageData(0, 0, n, n);
    for (let i = 0; i < img.data.length; i += 4) {
      let g = (rand() - 0.5) * 24;
      for (let j = 0; j < 3; j++) img.data[i + j] += g;
    }
    c.putImageData(img, 0, 0);
  }, [theme]);
  return (
    <canvas
      aria-hidden="true"
      ref={ref}
      width="320"
      height="320"
      className="art"
    />
  );
}
export function Wave({ engine }) {
  const ref = useRef();
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d");
    let id,
      t = 0,
      last = 0,
      level = 0;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    function draw(now) {
      id = requestAnimationFrame(draw);
      if (now - last < 32) return;
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        d = Math.min(devicePixelRatio, 2);
      let changed =
        canvas.width !== Math.round(w * d) ||
        canvas.height !== Math.round(h * d);
      if (changed) {
        canvas.width = Math.round(w * d);
        canvas.height = Math.round(h * d);
        ctx.setTransform(d, 0, 0, d, 0, 0);
      }
      let live = engine.inputs.length > 0;
      if (!changed && !live && level === 0 && last) return;
      level =
        0.78 * level +
        0.22 *
          Math.min(1, Math.max(0, ...engine.inputs.map((v) => v.level)) * 6);
      if (!live && level < 0.004) level = 0;
      if (live && !reduce)
        t += Math.min(0.07, (now - last) / 1000) * (0.7 + level * 2.7);
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 0.7;
      ctx.strokeStyle = "rgba(193,225,255,.115)";
      for (let i = -1; i < w / 34; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 34 + 14, 0);
        ctx.lineTo(i * 34 + 14, h);
        ctx.stroke();
      }
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath();
        ctx.moveTo(0, h * 0.46 + i * 34);
        ctx.lineTo(w, h * 0.46 + i * 34);
        ctx.stroke();
      }
      ctx.setLineDash([2, 5]);
      ctx.strokeStyle = "#ffffff75";
      ctx.beginPath();
      ctx.moveTo(0, h * 0.46);
      ctx.lineTo(w, h * 0.46);
      ctx.stroke();
      ctx.setLineDash([]);
      let colors = ["#8bcfff", "#e0ceff", "#75f9e3", "#ffffff"];
      for (let j = 0; j < 4; j++) {
        ctx.strokeStyle = colors[j];
        const path = (p) => {
          ctx.beginPath();
          for (let i = 0; i < w + 4; i += 3) {
            const x = i / w,
              env = 0.14 + 0.93 * Math.pow(Math.sin(Math.PI * x), 1.2);
            let y = x * 11.3 - 1.6 + t,
              delta = p * (0.58 + 0.36 * Math.cos(8 * x + t + j));
            let z =
              j === 0
                ? Math.sin(y + delta + 1.5) * 0.8 + 0.22 * Math.sin(17 * x + t)
                : j === 1
                  ? 0.92 * Math.sin(12 * x + t * 0.9 + 0.2 + delta) -
                    0.23 * Math.sin(18 * x + 1)
                  : j === 2
                    ? 0.87 * Math.sin(10.8 * x - 2.85 + t * 1.2 + delta) +
                      0.21 * Math.sin(21 * x + t)
                    : 0.87 * Math.sin(y + delta) +
                      0.3 * Math.sin(18 * x + t + 2.6);

            ctx.lineTo(
              i,
              h * 0.46 +
                env *
                  h *
                  (0.215 + level * 0.066) *
                  (z * (1 - p * 0.45) + p * 0.32 * Math.sin(8 * x + j + t)),
            );
          }
        };
        for (let k = 1; k <= 20; k++) {
          path(k / 20);
          ctx.lineWidth = 0.7;
          ctx.globalAlpha = 0.35 - 0.011 * k;
          ctx.stroke();
        }
        path(0);
        ctx.lineWidth = 1.7;
        ctx.globalAlpha = 0.94;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, []);
  return <canvas className="wave" ref={ref} aria-hidden="true" />;
}
export function Mark({ part = -1 }) {
  let points = [
    [8, 17, 26, 13, 22, 12, 6],
    [5, 11, 21, 13, 7, 15, 7],
    [6, 17, 9, 21, 12, 16, 6],
    [7, 10, 16, 22, 16, 10, 7],
    [5, 12, 18, 14, 18, 12, 5],
  ][part + 1];
  return (
    <svg
      viewBox="0 0 32 32"
      width={part < 0 ? 36 : 24}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth={part < 0 ? 3.2 : 2.4}
    >
      {points.map((h, i) => (
        <path key={i} d={`M${3 + i * 4.3} ${16 - h / 2}v${h}`} />
      ))}
    </svg>
  );
}
