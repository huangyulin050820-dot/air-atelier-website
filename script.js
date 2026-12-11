/* Air Atelier | HTML + CSS + JavaScript | 无构建步骤。
 * 本文件：绘画、工具栏、摄像头、MediaPipe 手势识别。
 * 图片为 index.html 内嵌 WebP；无需 assets 或 vendor 文件夹。
 * MediaPipe 在线资源需要联网，运行时仍使用 WASM 和模型。
 */
"use strict";
const $ = (id) => document.getElementById(id),
  art = $("art"),
  ctx = art.getContext("2d");
let strokes = [],
  undone = [],
  current = null,
  source = null,
  color = "#6d65d8",
  erase = false,
  paper = "#fffdf7",
  pointerId = null;
const colors = [
  "#6d65d8",
  "#334c3c",
  "#eaad54",
  "#df7e78",
  "#87a6ce",
  "#a5b880",
  "#34373c",
  "#ffffff",
];
function sync() {
  $("undo").disabled = !strokes.length;
  $("redo").disabled = !undone.length;
  $("strokeCount").textContent = strokes.length + " 笔";
  $("empty").hidden = !!(strokes.length || current);
}
function paint(s) {
  if (!s.points.length) return;
  ctx.save();
  ctx.globalCompositeOperation = s.erase ? "destination-out" : "source-over";
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.lineWidth = s.size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  const p = s.points;
  ctx.moveTo(p[0].x, p[0].y);
  if (p.length === 1) {
    ctx.arc(p[0].x, p[0].y, s.size / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y);
    ctx.stroke();
  }
  ctx.restore();
}
function render() {
  ctx.clearRect(0, 0, art.width, art.height);
  strokes.forEach(paint);
  if (current) paint(current);
  sync();
}
function begin(p, who) {
  if (current) end();
  source = who;
  current = { color, erase, size: Number($("size").value) * 2, points: [p] };
  paint(current);
  sync();
}
function move(p) {
  if (!current) return;
  const last = current.points.at(-1);
  if (Math.hypot(p.x - last.x, p.y - last.y) < 1) return;
  current.points.push(p);
  paint({ ...current, points: [last, p] });
}
function end() {
  if (current) {
    strokes.push(current);
    undone = [];
    current = null;
  }
  source = null;
  sync();
}
function choose(c) {
  end();
  color = c;
  $("customColor").value = c;
  document.querySelectorAll(".swatch").forEach((b) => {
    b.classList.toggle("active", b.dataset.color === c);
    b.setAttribute("aria-pressed", b.dataset.color === c);
  });
  $("brushDot").style.background = c;
  $("cursor").style.borderColor = c;
}
colors.forEach((c) => {
  const b = document.createElement("button");
  b.className = "swatch";
  b.style.background = c;
  b.dataset.color = c;
  b.title = "选择颜色 " + c;
  b.setAttribute("aria-label", b.title);
  b.onclick = () => choose(c);
  $("swatches").append(b);
});
choose(color);
$("customColor").oninput = (e) => choose(e.target.value);
function tool(value) {
  end();
  erase = value;
  for (const [id, on] of [
    ["pen", !value],
    ["eraser", value],
  ]) {
    $(id).classList.toggle("selected", on);
    $(id).setAttribute("aria-pressed", on);
  }
}
$("pen").onclick = () => tool(false);
$("eraser").onclick = () => tool(true);
$("size").oninput = () => {
  $("sizeLabel").value = $("size").value + " px";
  $("brushDot").style.width = $("brushDot").style.height =
    Math.min(30, Number($("size").value)) + "px";
};
$("paper").onchange = () => {
  paper = $("paper").value;
  $("paperArea").style.background = paper;
};
$("undo").onclick = () => {
  end();
  if (strokes.length) undone.push(strokes.pop());
  render();
};
$("redo").onclick = () => {
  end();
  if (undone.length) strokes.push(undone.pop());
  render();
};
$("clear").onclick = () => {
  end();
  if (strokes.length && confirm("清空当前作品？请先导出需要保留的画作。")) {
    strokes = [];
    undone = [];
    render();
  }
};
function localPoint(e) {
  const r = art.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1440, ((e.clientX - r.left) / r.width) * 1440)),
    y: Math.max(0, Math.min(1080, ((e.clientY - r.top) / r.height) * 1080)),
  };
}
art.onpointerdown = (e) => {
  if (pointerId !== null || e.button !== 0) return;
  e.preventDefault();
  pointerId = e.pointerId;
  art.setPointerCapture(e.pointerId);
  begin(localPoint(e), "pointer");
};
art.onpointermove = (e) => {
  if (pointerId === e.pointerId && source === "pointer") move(localPoint(e));
};
function release(e) {
  if (pointerId === e.pointerId) {
    end();
    pointerId = null;
  }
}
art.onpointerup = release;
art.onpointercancel = release;
art.onlostpointercapture = release;
$("save").onclick = () => {
  end();
  const out = document.createElement("canvas");
  out.width = 1440;
  out.height = 1080;
  const c = out.getContext("2d");
  c.fillStyle = paper;
  c.fillRect(0, 0, 1440, 1080);
  c.drawImage(art, 0, 0);
  out.toBlob(
    (blob) => {
      if (!blob) {
        status("导出失败，请重试。");
        return;
      }
      const a = document.createElement("a"),
        url = URL.createObjectURL(blob);
      a.href = url;
      a.download =
        "Air-Atelier-" +
        new Date().toISOString().slice(0, 10) +
        (blob.type === "image/webp" ? ".webp" : ".png");
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
    "image/webp",
    0.98,
  );
};
document.addEventListener("keydown", (e) => {
  if (["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    $(e.shiftKey ? "redo" : "undo").click();
  }
});
// Camera and recognition are initialized only after an explicit click.
let detector = null,
  stream = null,
  active = false,
  paused = false,
  loading = false,
  raf = 0,
  lastVideo = -1,
  lastFrame = 0,
  pinching = false,
  smoothed = null;
const video = $("video"),
  overlay = $("skeleton"),
  oc = overlay.getContext("2d");
function status(text) {
  if ($("status").textContent !== text) $("status").textContent = text;
}
function handEnd() {
  if (source === "hand") end();
  pinching = false;
  smoothed = null;
  $("cursor").hidden = true;
}
function stop() {
  active = false;
  cancelAnimationFrame(raf);
  handEnd();
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  oc.clearRect(0, 0, 640, 480);
  $("cameraPlaceholder").hidden = false;
  $("camera").textContent = "开启摄像头";
  $("pause").disabled = true;
  $("drawingState").textContent = "✦ 鼠标 / 触屏已就绪";
  status("摄像头已关闭，仍可使用鼠标或触屏绘画。");
}
async function start() {
  if (loading) return;
  if (active) {
    stop();
    return;
  }
  if (!window.isSecureContext || location.protocol === "file:") {
    status(
      "请用 VS Code Live Server 打开 localhost 页面，或通过 HTTPS 访问；不要直接双击文件开启手势。",
    );
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    status("当前浏览器不支持摄像头，请尝试新版 Chrome、Edge 或 Safari。");
    return;
  }
  loading = true;
  $("camera").disabled = true;
  $("camera").textContent = "正在启动…";
  try {
    status("正在申请摄像头权限，请选择允许…");
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 24, max: 30 },
      },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
    $("cameraPlaceholder").hidden = true;
    status("正在联网加载 MediaPipe 手势模型，首次启动请稍候…");
    if (!detector) {
      const { FilesetResolver, HandLandmarker } = await import(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/vision_bundle.mjs"
      );
      const files = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm",
      );
      detector = await HandLandmarker.createFromOptions(files, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });
    }
    active = true;
    paused = false;
    lastVideo = -1;
    lastFrame = 0;
    $("camera").textContent = "关闭摄像头";
    $("pause").disabled = false;
    $("pause").textContent = "暂停手势绘画";
    status("已就绪，请将一只手放入画面。");
    stream.getVideoTracks()[0].onended = () => {
      if (active) stop();
    };
    loop(performance.now());
  } catch (e) {
    stop();
    const messages = {
      NotAllowedError:
        "摄像头权限被拒绝。请在地址栏的网站权限中允许摄像头，然后重试。",
      NotFoundError: "未找到摄像头，请连接摄像头或切换设备。",
      NotReadableError: "摄像头可能被其他程序占用，请关闭占用程序后重试。",
    };
    status(
      messages[e.name] ||
        "启动失败：请检查网络能否访问 jsDelivr 和 Google 模型服务，并使用 localhost 或 HTTPS 打开。仍可用鼠标或触屏绘画。",
    );
    console.error(e);
  } finally {
    loading = false;
    $("camera").disabled = false;
    if (!active) $("camera").textContent = "重试开启摄像头";
  }
}
$("camera").onclick = start;
$("pause").onclick = () => {
  paused = !paused;
  handEnd();
  $("pause").textContent = paused ? "继续手势绘画" : "暂停手势绘画";
  status(
    paused ? "手势已暂停，可使用鼠标或触屏。" : "手势已恢复，请将手放入画面。",
  );
};
const connections = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [0, 17],
  [17, 18],
  [18, 19],
  [19, 20],
];
function processHand(lm) {
  oc.clearRect(0, 0, 640, 480);
  if (!lm) {
    handEnd();
    if (!paused) status("未检测到手，请让整只手进入镜头并保持光线充足。");
    $("drawingState").textContent = paused
      ? "Ⅱ 手势已暂停"
      : "◎ 等待手部进入画面";
    return;
  }
  oc.strokeStyle = "#bde4a2";
  oc.lineWidth = 2;
  for (const [a, b] of connections) {
    oc.beginPath();
    oc.moveTo((1 - lm[a].x) * 640, lm[a].y * 480);
    oc.lineTo((1 - lm[b].x) * 640, lm[b].y * 480);
    oc.stroke();
  }
  for (const p of lm) {
    oc.beginPath();
    oc.arc((1 - p.x) * 640, p.y * 480, 3, 0, Math.PI * 2);
    oc.fillStyle = "#ffffff";
    oc.fill();
  }
  if (paused || pointerId !== null) {
    handEnd();
    return;
  }
  const aspect = video.videoWidth / video.videoHeight || 4 / 3;
  const distance = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  const ratio = distance(lm[4], lm[8]) / Math.max(0.04, distance(lm[0], lm[9]));
  const threshold = Number($("sensitivity").value) / 100;
  const down = ratio < (pinching ? threshold + 0.13 : threshold);
  const target = {
    x: Math.max(0, Math.min(1440, (1 - lm[8].x) * 1440)),
    y: Math.max(0, Math.min(1080, lm[8].y * 1080)),
  };
  smoothed = smoothed
    ? {
        x: smoothed.x + (target.x - smoothed.x) * 0.4,
        y: smoothed.y + (target.y - smoothed.y) * 0.4,
      }
    : target;
  $("cursor").hidden = false;
  $("cursor").style.left = (smoothed.x / 1440) * 100 + "%";
  $("cursor").style.top = (smoothed.y / 1080) * 100 + "%";
  $("cursor").classList.toggle("down", down);
  if (down) {
    if (!pinching) begin({ ...smoothed }, "hand");
    else if (source === "hand") move({ ...smoothed });
  } else if (pinching && source === "hand") end();
  pinching = down;
  $("drawingState").textContent = down
    ? erase
      ? "● 正在擦除"
      : "● 正在绘画"
    : "✦ 松开漫游 · 捏合落笔";
  status(
    down
      ? "已识别捏合，移动食指进行" + (erase ? "擦除。" : "绘画。")
      : "已识别手部，捏合拇指与食指开始绘画。",
  );
}
function loop(now) {
  if (!active) return;
  try {
    if (
      video.readyState >= 2 &&
      video.currentTime !== lastVideo &&
      now - lastFrame > 45
    ) {
      lastVideo = video.currentTime;
      lastFrame = now;
      processHand(detector.detectForVideo(video, now).landmarks[0]);
    }
  } catch (e) {
    console.error(e);
    stop();
    status("识别中断，请重新开启摄像头。当前作品仍保留。");
    return;
  }
  raf = requestAnimationFrame(loop);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && active) {
    paused = true;
    handEnd();
    $("pause").textContent = "继续手势绘画";
    status("离开页面后已暂停绘画，返回后点击继续。");
  }
});
window.addEventListener("pagehide", stop);
sync();
