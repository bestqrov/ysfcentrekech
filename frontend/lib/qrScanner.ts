import jsQR from 'jsqr';

// Reads QR codes from the device camera. Uses the browser's BarcodeDetector when
// available (Chrome, Android) and falls back to jsQR (iPhone / Safari, Firefox).
export async function startQrScanner(video: HTMLVideoElement, onCode: (code: string) => void): Promise<() => void> {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    video.srcObject = stream;
    video.setAttribute('playsinline', 'true');
    await video.play();

    const Detector = (window as any).BarcodeDetector;
    const detector = Detector ? new Detector({ formats: ['qr_code'] }) : null;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let stopped = false;
    let last = '';
    let lastAt = 0;

    const emit = (value?: string | null) => {
        if (!value) return;
        const now = Date.now();
        if (value === last && now - lastAt < 3000) return; // same card held in front of the camera
        last = value; lastAt = now;
        onCode(value);
    };

    const tick = async () => {
        if (stopped) return;
        try {
            if (video.readyState >= 2) {
                if (detector) {
                    const codes = await detector.detect(video);
                    emit(codes?.[0]?.rawValue);
                } else if (ctx) {
                    const w = video.videoWidth, h = video.videoHeight;
                    const scale = Math.min(1, 640 / Math.max(w, h));
                    canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    emit(jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data);
                }
            }
        } catch { /* frame not ready */ }
        setTimeout(tick, 300);
    };
    tick();

    return () => { stopped = true; stream.getTracks().forEach(t => t.stop()); video.srcObject = null; };
}
