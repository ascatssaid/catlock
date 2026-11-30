import "./theme.css";
import "./style.css";
import { content } from "./content";
import {
  Buffer,
  HttpCachingChain,
  HttpChainClient,
  roundAt,
  timelockDecrypt,
  timelockEncrypt
} from "tlock-js";

const QUICKNET = {
  url: "https://api.drand.sh/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971",
  chainHash: "52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971",
  publicKey: "83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a",
  name: "drand quicknet"
} as const;

const FILE_FORMAT = "catlock/v1" as const;
const PAYLOAD_FORMAT = "catlock-letter/v1" as const;
const MAX_FILE_BYTES = 3 * 1024 * 1024;

type CatlockFile = {
  format: typeof FILE_FORMAT;
  title: string;
  createdAt: string;
  unlockAt: string;
  timezone: string;
  network: {
    name: typeof QUICKNET.name;
    chainHash: string;
  };
  round: number;
  ciphertext: string;
  ciphertextSha256: string;
};

type LetterPayload = {
  schema: typeof PAYLOAD_FORMAT;
  title: string;
  message: string;
  sender: string;
  recipient: string;
  createdAt: string;
  unlockAt: string;
  timezone: string;
};

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("App root is missing");

const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

app.innerHTML = `
  <div class="page-grain" aria-hidden="true"></div>
  <main class="site-shell">
    <header class="topbar">
      <span class="local-badge"><i></i> ${content.localOnly}</span>
    </header>

    <section class="intro" id="top" aria-labelledby="hero-title">
      <div>
        <p class="script-kicker">${content.heroKicker}</p>
        <h1 id="hero-title"><span>把一封信，</span><span>交给未来。</span></h1>
        <p>${content.heroSubtitle}</p>
      </div>
      <div class="intro-mark" aria-hidden="true">
        <span>CATLOCK</span>
        <b>FUTURE POST</b>
        <small id="timezone-label"></small>
      </div>
    </section>

    <section class="post-office" id="post-office" aria-labelledby="office-title">
      <div class="tool-window">
        <h2 id="office-title" class="sr-only">Catlock 时间邮局</h2>
        <div class="mode-tabs" role="tablist" aria-label="邮局窗口">
          <button id="seal-tab" class="mode-tab" role="tab" aria-selected="true" aria-controls="seal-panel" type="button">
            封存
          </button>
          <button id="open-tab" class="mode-tab" role="tab" aria-selected="false" aria-controls="open-panel" type="button">
            打开
          </button>
        </div>

        <section id="seal-panel" class="tool-panel active" role="tabpanel" aria-labelledby="seal-tab">
          <form id="seal-form" class="letter-form">
            <div class="form-intro">
              <div>
                <p class="mini-script">${content.composeKicker}</p>
                <h3>${content.composeTitle}</h3>
              </div>
              <span class="privacy-note">正文不上传</span>
            </div>

            <label class="field">
              <span>信封名字</span>
              <input id="letter-title" maxlength="72" value="${content.defaultLetterTitle}" autocomplete="off" />
            </label>

            <label class="field">
              <span>信件正文</span>
              <textarea id="letter-message" maxlength="20000" placeholder="有些话不必现在得到回答。"></textarea>
            </label>

            <details class="optional-details">
              <summary>写上寄件人与收件人 <small>可选</small></summary>
              <div class="two-fields">
                <label class="field">
                  <span>寄件人</span>
                  <input id="letter-sender" maxlength="48" placeholder="例如：今天的我" autocomplete="off" />
                </label>
                <label class="field">
                  <span>收件人</span>
                  <input id="letter-recipient" maxlength="48" placeholder="例如：明年的你" autocomplete="off" />
                </label>
              </div>
            </details>

            <div class="field">
              <span class="field-label">开启时间</span>
              <div class="date-row">
                <input id="unlock-at" type="datetime-local" step="60" />
                <span class="timezone-pill" id="field-timezone"></span>
              </div>
            </div>

            <div class="quick-times" aria-label="快捷设置开启时间">
              <button type="button" data-offset-minutes="10" aria-pressed="false">10 分钟</button>
              <button type="button" data-offset-minutes="1440" aria-pressed="false">明天</button>
              <button type="button" data-offset-minutes="10080" aria-pressed="false">一周后</button>
            </div>

            <button id="seal-button" class="button primary submit-button" type="submit">封存信件</button>
            <p id="seal-status" class="status" role="status" aria-live="polite"></p>

            <div id="seal-result" class="seal-result" aria-live="polite">
              <div class="result-stamp">SEALED</div>
              <div>
                <h4>信封已经封好</h4>
                <p>下载这份文件，它就是未来打开信件的唯一凭证。</p>
              </div>
              <div class="result-actions">
                <button id="download-button" class="button primary" type="button">下载 .catlock</button>
                <button id="copy-button" class="button quiet" type="button">复制 JSON</button>
              </div>
              <details class="file-details">
                <summary>查看文件指纹</summary>
                <code id="seal-fingerprint" class="fingerprint"></code>
              </details>
            </div>
          </form>
        </section>

        <section id="open-panel" class="tool-panel" role="tabpanel" aria-labelledby="open-tab">
          <div class="letter-form">
            <div class="form-intro">
              <div>
                <p class="mini-script">${content.receiveKicker}</p>
                <h3>${content.receiveTitle}</h3>
              </div>
              <span class="privacy-note">只在本机读取</span>
            </div>

            <div id="drop-zone" class="drop-zone" tabindex="0" role="button" aria-controls="file-input">
              <svg viewBox="0 0 72 54" aria-hidden="true">
                <path d="M3 8h66v42H3z" />
                <path d="m3 9 33 25L69 9M3 50l23-23M69 50 46 27" />
              </svg>
              <strong>选择一份 <code>.catlock</code> 信封</strong>
              <span>也可以把文件拖到这里</span>
              <input id="file-input" type="file" accept=".catlock,application/json,application/vnd.catlock+json" />
            </div>

            <details class="paste-details">
              <summary>改为粘贴 JSON</summary>
              <textarea id="paste-capsule" placeholder="粘贴 .catlock 文件里的 JSON"></textarea>
              <button id="load-paste-button" class="button quiet" type="button">载入</button>
            </details>

            <p id="open-status" class="status" role="status" aria-live="polite"></p>

            <div id="loaded-card" class="loaded-card">
              <div class="loaded-heading">
                <div>
                  <span>信封已载入</span>
                  <h4 id="loaded-title"></h4>
                </div>
                <div class="received-mark">✓</div>
              </div>
              <div class="countdown" aria-label="距离开启时间">
                <div><b id="count-days">—</b><span>天</span></div>
                <div><b id="count-hours">—</b><span>时</span></div>
                <div><b id="count-minutes">—</b><span>分</span></div>
                <div><b id="count-seconds">—</b><span>秒</span></div>
              </div>
              <button id="unlock-button" class="button primary submit-button" type="button">打开信封</button>
              <details class="file-details loaded-details">
                <summary>查看信封信息</summary>
                <div class="meta-grid">
                  <div><span>封存时间</span><strong id="loaded-created"></strong></div>
                  <div><span>约定开启</span><strong id="loaded-unlock"></strong></div>
                  <div><span>时间网络</span><strong>drand quicknet</strong></div>
                  <div><span>目标轮次</span><strong id="loaded-round"></strong></div>
                </div>
                <code id="loaded-fingerprint" class="fingerprint"></code>
              </details>
            </div>

            <article id="revealed-letter" class="revealed-letter">
              <p class="mini-script">${content.deliveredKicker}</p>
              <h3 id="revealed-title"></h3>
              <p id="revealed-message"></p>
              <footer id="revealed-footer"></footer>
            </article>
          </div>
        </section>
      </div>
    </section>

    <footer class="footer">
      <p>${content.footerNote}</p>
      <a href="https://docs.drand.love/docs/timelock-encryption/" target="_blank" rel="noreferrer">时间锁原理与边界</a>
    </footer>
  </main>
`;

const byId = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: ${id}`);
  return element as T;
};

const sealTab = byId<HTMLButtonElement>("seal-tab");
const openTab = byId<HTMLButtonElement>("open-tab");
const sealPanel = byId<HTMLElement>("seal-panel");
const openPanel = byId<HTMLElement>("open-panel");
const sealForm = byId<HTMLFormElement>("seal-form");
const titleInput = byId<HTMLInputElement>("letter-title");
const messageInput = byId<HTMLTextAreaElement>("letter-message");
const senderInput = byId<HTMLInputElement>("letter-sender");
const recipientInput = byId<HTMLInputElement>("letter-recipient");
const unlockInput = byId<HTMLInputElement>("unlock-at");
const sealButton = byId<HTMLButtonElement>("seal-button");
const sealStatus = byId<HTMLParagraphElement>("seal-status");
const sealResult = byId<HTMLDivElement>("seal-result");
const sealFingerprint = byId<HTMLElement>("seal-fingerprint");
const downloadButton = byId<HTMLButtonElement>("download-button");
const copyButton = byId<HTMLButtonElement>("copy-button");
const fileInput = byId<HTMLInputElement>("file-input");
const dropZone = byId<HTMLDivElement>("drop-zone");
const pasteCapsule = byId<HTMLTextAreaElement>("paste-capsule");
const loadPasteButton = byId<HTMLButtonElement>("load-paste-button");
const openStatus = byId<HTMLParagraphElement>("open-status");
const loadedCard = byId<HTMLDivElement>("loaded-card");
const unlockButton = byId<HTMLButtonElement>("unlock-button");
const revealedLetter = byId<HTMLElement>("revealed-letter");

let generatedFile: CatlockFile | null = null;
let loadedFile: CatlockFile | null = null;
let countdownTimer: number | undefined;

function quicknetClient(): HttpChainClient {
  const options = {
    disableBeaconVerification: false,
    noCache: false,
    chainVerificationParams: {
      chainHash: QUICKNET.chainHash,
      publicKey: QUICKNET.publicKey
    }
  };
  return new HttpChainClient(new HttpCachingChain(QUICKNET.url, options), options, {});
}

function setActiveMode(mode: "seal" | "open", scroll = false): void {
  const sealing = mode === "seal";
  sealTab.setAttribute("aria-selected", String(sealing));
  openTab.setAttribute("aria-selected", String(!sealing));
  sealPanel.classList.toggle("active", sealing);
  openPanel.classList.toggle("active", !sealing);
  if (scroll) byId<HTMLElement>("post-office").scrollIntoView({ behavior: "smooth", block: "start" });
}

function localInputValue(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number): string => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function parseLocalInput(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return Number.NaN;
  return new Date(value).getTime();
}

function formatInZone(iso: string, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(new Date(iso)).replace(/\//g, "-");
  } catch {
    return new Date(iso).toLocaleString("zh-CN", { hour12: false });
  }
}

function setStatus(element: HTMLElement, message: string, kind: "plain" | "error" | "success" = "plain"): void {
  element.textContent = message;
  element.classList.toggle("error", kind === "error");
  element.classList.toggle("success", kind === "success");
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function parseCatlock(raw: string): CatlockFile {
  if (new Blob([raw]).size > MAX_FILE_BYTES) throw new Error("这只信封太大了，当前版本最多读取 3 MB。");
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object") throw new Error("这不是一份完整的 Catlock 信封。");
  const candidate = parsed as Partial<CatlockFile>;
  const createdTime = Date.parse(candidate.createdAt ?? "");
  const unlockTime = Date.parse(candidate.unlockAt ?? "");

  if (
    candidate.format !== FILE_FORMAT ||
    typeof candidate.title !== "string" ||
    candidate.title.length > 120 ||
    !Number.isFinite(createdTime) ||
    !Number.isFinite(unlockTime) ||
    typeof candidate.timezone !== "string" ||
    candidate.timezone.length > 80 ||
    candidate.network?.name !== QUICKNET.name ||
    candidate.network.chainHash !== QUICKNET.chainHash ||
    !Number.isSafeInteger(candidate.round) ||
    (candidate.round ?? 0) <= 0 ||
    typeof candidate.ciphertext !== "string" ||
    candidate.ciphertext.length < 40 ||
    typeof candidate.ciphertextSha256 !== "string" ||
    !/^[a-f0-9]{64}$/.test(candidate.ciphertextSha256)
  ) {
    throw new Error("信封格式不完整，或使用了不兼容的时间网络。");
  }

  return candidate as CatlockFile;
}

async function sealLetter(): Promise<void> {
  const title = titleInput.value.trim();
  const message = messageInput.value.trim();
  const sender = senderInput.value.trim();
  const recipient = recipientInput.value.trim();
  const unlockTimestamp = parseLocalInput(unlockInput.value);

  generatedFile = null;
  sealResult.classList.remove("visible");

  if (!title) return setStatus(sealStatus, "请先给信封写一个公开可见的名字。", "error");
  if (!message) return setStatus(sealStatus, "信纸还是空的。先写下一句话吧。", "error");
  if (!Number.isFinite(unlockTimestamp)) return setStatus(sealStatus, "开启时间的格式不正确。", "error");
  if (unlockTimestamp < Date.now() + 60_000) return setStatus(sealStatus, "请把开启时间设在至少一分钟以后。", "error");

  const createdAt = new Date().toISOString();
  const unlockAt = new Date(unlockTimestamp).toISOString();
  const payload: LetterPayload = {
    schema: PAYLOAD_FORMAT,
    title,
    message,
    sender,
    recipient,
    createdAt,
    unlockAt,
    timezone: detectedTimezone
  };

  sealButton.disabled = true;
  setStatus(sealStatus, "正在向时间网络确认未来的投递轮次……");

  try {
    const client = quicknetClient();
    const info = await client.chain().info();
    const round = roundAt(unlockTimestamp, info);
    setStatus(sealStatus, `正在将钥匙锁到 drand 第 ${round.toLocaleString("zh-CN")} 轮……`);
    const ciphertext = await timelockEncrypt(round, Buffer.from(JSON.stringify(payload)), client);
    const ciphertextSha256 = await sha256(ciphertext);

    generatedFile = {
      format: FILE_FORMAT,
      title,
      createdAt,
      unlockAt,
      timezone: detectedTimezone,
      network: { name: QUICKNET.name, chainHash: QUICKNET.chainHash },
      round,
      ciphertext,
      ciphertextSha256
    };

    messageInput.value = "";
    sealFingerprint.textContent = `SHA-256  ${ciphertextSha256}`;
    sealResult.classList.add("visible");
    setStatus(sealStatus, "投递完成。输入框里的明文已经清除，只留下加密信封。", "success");
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    setStatus(sealStatus, `暂时没能封好：${detail}`, "error");
  } finally {
    sealButton.disabled = false;
  }
}

function catlockFilename(file: CatlockFile): string {
  const date = file.unlockAt.slice(0, 10);
  const safeTitle = file.title.replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "letter";
  return `${date}_${safeTitle}.catlock`;
}

function downloadCatlock(): void {
  if (!generatedFile) return;
  const blob = new Blob([JSON.stringify(generatedFile, null, 2)], { type: "application/vnd.catlock+json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = catlockFilename(generatedFile);
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 500);
}

async function copyCatlock(): Promise<void> {
  if (!generatedFile) return;
  try {
    await navigator.clipboard.writeText(JSON.stringify(generatedFile, null, 2));
    setStatus(sealStatus, "完整的 Catlock JSON 已复制。", "success");
  } catch {
    setStatus(sealStatus, "浏览器没有允许复制，请直接下载文件。", "error");
  }
}

async function loadCatlock(raw: string): Promise<void> {
  revealedLetter.classList.remove("visible");
  loadedCard.classList.remove("visible");
  const file = parseCatlock(raw);
  const actualHash = await sha256(file.ciphertext);
  if (actualHash !== file.ciphertextSha256) {
    throw new Error("密文指纹不一致：这份信封可能已经损坏或被改动。提醒：指纹只能检查密文，不是发送者签名。");
  }

  loadedFile = file;
  byId<HTMLElement>("loaded-title").textContent = file.title;
  byId<HTMLElement>("loaded-created").textContent = formatInZone(file.createdAt, file.timezone);
  byId<HTMLElement>("loaded-unlock").textContent = formatInZone(file.unlockAt, file.timezone);
  byId<HTMLElement>("loaded-round").textContent = file.round.toLocaleString("zh-CN");
  byId<HTMLElement>("loaded-fingerprint").textContent = `SHA-256  ${file.ciphertextSha256}`;
  loadedCard.classList.add("visible");
  setStatus(openStatus, "密文指纹吻合，信封已安全载入。", "success");
  startCountdown();
}

function startCountdown(): void {
  if (countdownTimer) window.clearInterval(countdownTimer);
  updateCountdown();
  countdownTimer = window.setInterval(updateCountdown, 1000);
}

function updateCountdown(): void {
  if (!loadedFile) return;
  const remaining = Math.max(0, new Date(loadedFile.unlockAt).getTime() - Date.now());
  const totalSeconds = Math.floor(remaining / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  byId<HTMLElement>("count-days").textContent = String(days);
  byId<HTMLElement>("count-hours").textContent = String(hours).padStart(2, "0");
  byId<HTMLElement>("count-minutes").textContent = String(minutes).padStart(2, "0");
  byId<HTMLElement>("count-seconds").textContent = String(seconds).padStart(2, "0");
  unlockButton.textContent = remaining > 0 ? "还没到站，试着检查钥匙" : "请时间递来钥匙";
}

async function unlockCatlock(): Promise<void> {
  if (!loadedFile) return;
  unlockButton.disabled = true;
  setStatus(openStatus, "正在向 drand 请求约定轮次的时间信标……");

  try {
    const client = quicknetClient();
    const plaintext = await timelockDecrypt(loadedFile.ciphertext, client);
    const parsed: unknown = JSON.parse(plaintext.toString());
    if (!parsed || typeof parsed !== "object") throw new Error("信件内部不是完整的 Catlock 载荷。");
    const payload = parsed as Partial<LetterPayload>;

    if (
      payload.schema !== PAYLOAD_FORMAT ||
      typeof payload.title !== "string" ||
      typeof payload.message !== "string" ||
      typeof payload.sender !== "string" ||
      typeof payload.recipient !== "string" ||
      typeof payload.createdAt !== "string" ||
      typeof payload.unlockAt !== "string" ||
      typeof payload.timezone !== "string"
    ) {
      throw new Error("信件已经解密，但内部格式不完整。 ");
    }

    if (
      payload.title !== loadedFile.title ||
      payload.createdAt !== loadedFile.createdAt ||
      payload.unlockAt !== loadedFile.unlockAt ||
      payload.timezone !== loadedFile.timezone
    ) {
      throw new Error("信封外部信息与解密后的内部记录不一致，文件元数据可能被改动。 ");
    }

    byId<HTMLElement>("revealed-title").textContent = payload.title;
    byId<HTMLElement>("revealed-message").textContent = payload.message;
    const route = [payload.sender || "未署名", payload.recipient || "未来的收件人"].join(" → ");
    byId<HTMLElement>("revealed-footer").textContent = `${route} · 封存于 ${formatInZone(payload.createdAt, payload.timezone)}`;
    revealedLetter.classList.add("visible");
    revealedLetter.scrollIntoView({ behavior: "smooth", block: "center" });
    setStatus(openStatus, "时间到了，这封信已经安全抵达。", "success");
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    const early = Date.now() < new Date(loadedFile.unlockAt).getTime();
    setStatus(
      openStatus,
      early ? "还没到约定时间。drand 尚未发布那一轮的钥匙，信封守住了正文。" : `暂时没能打开：${detail}`,
      early ? "plain" : "error"
    );
  } finally {
    unlockButton.disabled = false;
  }
}

async function readFile(file: File): Promise<void> {
  if (file.size > MAX_FILE_BYTES) {
    setStatus(openStatus, "这只信封超过 3 MB，当前版本不会读取它。", "error");
    return;
  }
  try {
    await loadCatlock(await file.text());
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    setStatus(openStatus, detail, "error");
    loadedCard.classList.remove("visible");
  }
}

function setOffset(minutes: number): void {
  unlockInput.value = localInputValue(Date.now() + minutes * 60_000);
}

sealTab.addEventListener("click", () => setActiveMode("seal"));
openTab.addEventListener("click", () => setActiveMode("open"));
document.querySelectorAll<HTMLButtonElement>("[data-open-mode]").forEach((button) => {
  button.addEventListener("click", () => setActiveMode(button.dataset.openMode === "open" ? "open" : "seal", true));
});

sealForm.addEventListener("submit", (event) => {
  event.preventDefault();
  void sealLetter();
});
downloadButton.addEventListener("click", downloadCatlock);
copyButton.addEventListener("click", () => void copyCatlock());
unlockButton.addEventListener("click", () => void unlockCatlock());

const quickTimeButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-offset-minutes]")
);

const clearQuickTimeSelection = () => {
  quickTimeButtons.forEach((button) => button.setAttribute("aria-pressed", "false"));
};

quickTimeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setOffset(Number(button.dataset.offsetMinutes));
    clearQuickTimeSelection();
    button.setAttribute("aria-pressed", "true");
  });
});

unlockInput.addEventListener("input", clearQuickTimeSelection);

dropZone.addEventListener("click", () => fileInput.click());
dropZone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    fileInput.click();
  }
});
fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (file) void readFile(file);
});

for (const eventName of ["dragenter", "dragover"]) {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.add("dragging");
  });
}
for (const eventName of ["dragleave", "drop"]) {
  dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropZone.classList.remove("dragging");
  });
}
dropZone.addEventListener("drop", (event) => {
  const file = event.dataTransfer?.files?.[0];
  if (file) void readFile(file);
});

loadPasteButton.addEventListener("click", () => {
  void loadCatlock(pasteCapsule.value.trim()).catch((error: unknown) => {
    const detail = error instanceof Error ? error.message : String(error);
    setStatus(openStatus, detail, "error");
    loadedCard.classList.remove("visible");
  });
});

byId<HTMLElement>("timezone-label").textContent = `LOCAL TIME · ${detectedTimezone}`;
byId<HTMLElement>("field-timezone").textContent = detectedTimezone;
unlockInput.value = localInputValue(Date.now() + 24 * 60 * 60 * 1000);
