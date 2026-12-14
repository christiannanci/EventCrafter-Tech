import React from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button } from '@/components/ui/button';
import { MapPin } from 'lucide-react';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

function ClickMarker({ position, onPick }) {
  const map = useMapEvents({
    click(e) { onPick({ lat: e.latlng.lat, lng: e.latlng.lng }); map.flyTo(e.latlng, Math.max(map.getZoom(), 16)); },
  });
  return position ? <Marker position={[position.lat, position.lng]} /> : null;
}

function Recenter({ position }) {
  const map = useMap();
  React.useEffect(() => { if (position) map.setView([position.lat, position.lng], Math.max(map.getZoom(), 16)); }, [position?.lat, position?.lng]);
  return null;
}

// Carte pour placer le lieu exact de la prestation (OpenStreetMap, gratuit).
// value = { lat, lng } ou null ; onChange({ lat, lng }).
export default function LocationPicker({ value, onChange, disabled = false }) {
  const has = value && Number.isFinite(Number(value.lat)) && Number.isFinite(Number(value.lng));
  const pos = has ? { lat: Number(value.lat), lng: Number(value.lng) } : null;
  const useMyPosition = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (p) => onChange({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => {}, { enableHighAccuracy: true, timeout: 15000 });
  };
  return (
    <div className="space-y-2">
      <div className="h-[260px] w-full rounded-lg overflow-hidden border border-stone-200 relative z-0">
        <MapContainer center={pos ? [pos.lat, pos.lng] : [4.0511, 9.7679]} zoom={pos ? 16 : 12} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
          <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <Recenter position={pos} />
          {!disabled && <ClickMarker position={pos} onPick={onChange} />}
          {disabled && pos && <Marker position={[pos.lat, pos.lng]} />}
        </MapContainer>
      </div>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-xs text-stone-500">
          {pos ? `Point placé (${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)})` : "Touchez la carte pour placer le lieu exact de la prestation."}
        </p>
        {!disabled && (
          <Button type="button" size="sm" variant="outline" onClick={useMyPosition}>
            <MapPin className="w-4 h-4 mr-1" /> Utiliser ma position actuelle
          </Button>
        )}
      </div>
    </div>
  );
}
