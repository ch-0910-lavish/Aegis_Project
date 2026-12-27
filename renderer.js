const API = 'http://localhost:5000/api';
let sessionData = null;
let timerInt = null;

let isExamActive = false;
let isWarningShowing = false;
let tabWarnings = 0;

// MediaPipe Face Tracking Variables
let camera = null;
let faceMesh = null;
let gazeAwayCounter = 0;

document.addEventListener("DOMContentLoaded", () => {
    renderKaTeXEquations();
    verifyRealWebcam();
    drawInvisibleWatermark("ROLL:2026-ECE-109|DEV:MAC-AEGIS-PRO");
});

function renderKaTeXEquations() {
    if (window.renderMathInElement) {
        renderMathInElement(document.body, {
            delimiters: [
                {left: '$$', right: '$$', display: true},
                {left: '$', right: '$', display: false}
            ],
            throwOnError: false
        });
    }
}

// Draw Steganographic Invisible Watermark across viewport
function drawInvisibleWatermark(payloadText) {
    const canvas = document.getElementById('watermarkCanvas');
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.font = '14px JetBrains Mono';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    
    for (let y = 40; y < canvas.height; y += 120) {
        for (let x = 30; x < canvas.width; x += 320) {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(-Math.PI / 12);
            ctx.fillText(payloadText, 0, 0);
            ctx.restore();
        }
    }
}

window.addEventListener('resize', () => {
    drawInvisibleWatermark("ROLL:2026-ECE-109|DEV:MAC-AEGIS-PRO");
});

async function verifyRealWebcam() {
    try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(device => device.kind === 'videoinput');
        const BLOCKED_DRIVERS = ['obs', 'virtual', 'manycam', 'splitcam', 'xsplit'];
        
        for (let device of videoDevices) {
            const label = device.label.toLowerCase();
            if (BLOCKED_DRIVERS.some(driver => label.includes(driver))) {
                alert("[SECURITY VIOLATION] Virtual Camera / Deepfake Driver Detected!");
                quitApp();
                return false;
            }
        }
        return true;
    } catch (err) {
        console.error("Webcam check error:", err);
        return false;
    }
}

// Initialize MediaPipe AI Neural Face Mesh Tracker
function initGazeTracker() {
    const videoElement = document.getElementById('webcamFeed');
    if (!videoElement) return;
    
    faceMesh = new FaceMesh({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`
    });

    faceMesh.setOptions({
        maxNumFaces: 1,
        refineLandmarks: true,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5
    });

    faceMesh.onResults(onFaceMeshResults);

    camera = new Camera(videoElement, {
        onFrame: async () => {
            if (isExamActive) {
                await faceMesh.send({ image: videoElement });
            }
        },
        width: 320,
        height: 240
    });
    camera.start();
}

function onFaceMeshResults(results) {
    if (!isExamActive) return;

    const badge = document.getElementById('gazeStatusBadge');

    if (!results.multiFaceLandmarks || results.multiFaceLandmarks.length === 0) {
        gazeAwayCounter++;
        if (badge) {
            badge.innerText = "NO FACE DETECTED";
            badge.className = "px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 text-[10px] font-mono";
        }
    } else {
        const landmarks = results.multiFaceLandmarks[0];
        const nose = landmarks[1];
        const leftEye = landmarks[33];
        const rightEye = landmarks[263];

        const horizontalOffset = Math.abs((nose.x - (leftEye.x + rightEye.x) / 2));
        
        if (horizontalOffset > 0.08) {
            gazeAwayCounter++;
            if (badge) {
                badge.innerText = "LOOKING AWAY";
                badge.className = "px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 text-[10px] font-mono";
            }
        } else {
            gazeAwayCounter = 0;
            if (badge) {
                badge.innerText = "FORWARD";
                badge.className = "px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px] font-mono";
            }
        }
    }

    if (gazeAwayCounter > 30) {
        gazeAwayCounter = 0;
        handleTabViolation();
    }
}

function previewAnswerMath(idx) {
    const val = document.getElementById(`ans_${idx}`).value;
    const prev = document.getElementById(`prev_${idx}`);
    if (prev && window.katex) {
        try {
            window.katex.render(val || "...", prev, { throwOnError: false });
        } catch(e) {}
    }
}

if (window.aegisBridge) {
    window.aegisBridge.onFocusChanged(({ focused }) => {
        if (!focused && isExamActive) handleTabViolation();
    });
}

function quitApp() {
    if (window.aegisBridge) window.aegisBridge.forceQuitApp();
    else window.close();
}

function showScreen(id) {
    if (id !== 'examScreen') isExamActive = false;
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function generatePaper() {
    const examType = document.getElementById('examSelect').value;
    const unlockWindowMinutes = parseFloat(document.getElementById('timerWindowSelect').value);

    try {
        const response = await fetch(`${API}/generate-paper`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ examType, unlockWindowMinutes })
        });
        
        sessionData = await response.json();
        
        document.getElementById('cipherText').innerText = sessionData.encryptedBuffer;
        document.getElementById('k1').innerText = sessionData.keyNodes[0];
        document.getElementById('k2').innerText = sessionData.keyNodes[1];
        document.getElementById('k3').innerText = sessionData.keyNodes[2];
        
        document.getElementById('encryptionResult').classList.remove('hidden');
    } catch (err) {
        console.error("API Error:", err);
        alert("Failed to connect to AEGIS Backend Server!");
    }
}

function startTimerPage() {
    showScreen('vaultScreen');
    
    let totalSeconds = Math.floor(sessionData.unlockWindowMinutes * 60);
    const timerElem = document.getElementById('vaultTimer');

    if (timerInt) clearInterval(timerInt);

    timerInt = setInterval(() => {
        const mins = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
        const secs = (totalSeconds % 60).toString().padStart(2, '0');
        timerElem.innerText = `${mins}:${secs}`;

        if (totalSeconds <= 0) {
            clearInterval(timerInt);
            document.getElementById('pinModal').classList.remove('hidden');
        }
        totalSeconds--;
    }, 1000);
}

async function submitPinModal() {
    const pin = document.getElementById('chiefPinInput').value;
    
    try {
        const response = await fetch(`${API}/unlock-paper`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId: sessionData.sessionId, pin })
        });

        const data = await response.json();
        
        if (data.success) {
            document.getElementById('pinModal').classList.add('hidden');
            renderExamArena(data.questions);
        } else {
            alert(data.message || "Invalid Chief Security PIN!");
        }
    } catch (err) {
        alert("Error validating security PIN.");
    }
}

function renderExamArena(questions) {
    showScreen('examScreen');
    isExamActive = true;
    tabWarnings = 0;
    document.getElementById('strikeCount').innerText = "0";

    const container = document.getElementById('questionsContainer');
    container.innerHTML = '';

    questions.forEach((q, idx) => {
        const qCard = document.createElement('div');
        qCard.className = 'p-5 bg-gray-950/80 rounded-2xl border border-gray-800 space-y-3';
        
        qCard.innerHTML = `
            <div class="text-xs font-bold text-gray-200">Q${idx + 1}. ${q.question}</div>
            <textarea id="ans_${idx}" oninput="previewAnswerMath(${idx})" placeholder="Type your answer here (LaTeX supported e.g. $x^2$)..." class="w-full bg-gray-900 border border-gray-800 rounded-xl p-3 text-xs text-gray-200 focus:border-cyan-400 focus:outline-none h-20 font-mono"></textarea>
            <div class="text-[11px] text-cyan-400 font-mono">LaTeX Preview: <span id="prev_${idx}" class="text-gray-300">...</span></div>
        `;
        container.appendChild(qCard);
    });

    renderKaTeXEquations();
    if (!camera) initGazeTracker();
}

function handleTabViolation() {
    if (!isExamActive || isWarningShowing) return;

    tabWarnings++;
    isWarningShowing = true;

    if (window.aegisBridge) {
        window.aegisBridge.triggerSecurityAlert(`Exam Focus Shift Violation #${tabWarnings}`);
    }

    if (tabWarnings >= 3) {
        alert("[SECURITY SYSTEM LOCKOUT] Maximum security strikes reached! Auto-submitting paper...");
        submitExam(true);
    } else {
        document.getElementById('warningModalStrike').innerText = tabWarnings;
        document.getElementById('strikeCount').innerText = tabWarnings;
        document.getElementById('warningModal').classList.remove('hidden');
    }
}

function acknowledgeWarning() {
    document.getElementById('warningModal').classList.add('hidden');
    isWarningShowing = false;
}

async function submitExam(autoSubmitted = false) {
    isExamActive = false;
    
    const answers = [];
    let idx = 0;
    while (document.getElementById(`ans_${idx}`)) {
        answers.push(document.getElementById(`ans_${idx}`).value);
        idx++;
    }

    try {
        const response = await fetch(`${API}/submit-exam`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                sessionId: sessionData.sessionId,
                answers,
                strikes: tabWarnings,
                autoSubmitted
            })
        });

        const result = await response.json();
        showResultsScreen(result);
    } catch (err) {
        alert("Failed to submit exam paper to AI Server.");
    }
}

function showResultsScreen(result) {
    showScreen('resultScreen');
    const container = document.getElementById('resultContent');
    
    container.innerHTML = `
        <div class="p-4 bg-gray-950 border border-amber-500/30 rounded-2xl space-y-2">
            <div class="text-amber-400 font-bold">TOTAL SCORE: ${result.score} / ${result.maxScore}</div>
            <div class="text-gray-400">Security Strikes Registered: <span class="text-rose-400">${result.strikes}</span></div>
            <div class="text-gray-400">Status: <span class="text-emerald-400">${result.status}</span></div>
        </div>
        <div class="p-4 bg-gray-950 border border-gray-800 rounded-2xl text-gray-300">
            <strong>AI Feedback:</strong>
            <p class="mt-1">${result.feedback}</p>
        </div>
    `;
}

async function openResultsModule() {
    try {
        const res = await fetch(`${API}/get-latest-results`);
        const data = await res.json();
        showResultsScreen(data);
    } catch (err) {
        alert("No active test result found on server.");
    }
}

async function runScan() {
    const fileInput = document.getElementById('leakPhotoFile');
    const scanOut = document.getElementById('scanOut');

    if (!fileInput.files || fileInput.files.length === 0) {
        alert("Please select an image file to scan!");
        return;
    }

    const formData = new FormData();
    formData.append('leakPhoto', fileInput.files[0]);

    scanOut.innerText = "Analyzing image steganography vectors...";

    try {
        const res = await fetch(`${API}/scan-leak-photo`, {
            method: 'POST',
            body: formData
        });
        const data = await res.json();

        scanOut.innerHTML = `
            <div class="text-rose-400 font-bold">SCAN COMPLETE: ${data.status}</div>
            <div class="text-gray-300 mt-2">Extracted Payload: <span class="text-cyan-400">${data.payload}</span></div>
            <div class="text-gray-400 mt-1">Matched Student Roll: ${data.rollNo}</div>
            <div class="text-gray-400">Device Signature: ${data.deviceSignature}</div>
        `;
    } catch (err) {
        scanOut.innerText = "Error scanning leak image watermark.";
    }
}
