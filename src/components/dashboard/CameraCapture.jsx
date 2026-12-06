import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Camera, X } from 'lucide-react';

// Prise de photo DANS l'application (pas d'import depuis la galerie) : flux camera -> image JPEG.
export default function CameraCapture({ open, onOpenChange, onCapture }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [error, setError] = useState('');

  const stop = () => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; };

  useEffect(() => {
    if (!open) { stop(); return; }
    setError('');
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        streamRef.current = stream;
        if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => {}); }
      } catch (e) {
        setError("Caméra indisponible. Autorisez l'accès à la caméra dans votre navigateur, puis réessayez.");
      }
    })();
    return stop;
  }, [open]);

  const snap = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    c.toBlob((blob) => {
      if (!blob) return;
      const file = new File([blob], `preuve-${Date.now()}.jpg`, { type: 'image/jpeg' });
      onCapture(file);
      stop();
      onOpenChange(false);
    }, 'image/jpeg', 0.85);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Prendre une photo</DialogTitle></DialogHeader>
        {error ? (
          <p className="text-sm text-red-600 py-6">{error}</p>
        ) : (
          <video ref={videoRef} playsInline muted className="w-full rounded-lg bg-black aspect-[4/3] object-cover" />
        )}
        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}><X className="w-4 h-4 mr-1" />Fermer</Button>
          {!error && <Button onClick={snap}><Camera className="w-4 h-4 mr-1" />Capturer</Button>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
