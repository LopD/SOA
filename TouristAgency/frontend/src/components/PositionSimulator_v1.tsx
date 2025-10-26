import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import axios from 'axios';
import './PositionSimulator.css';

// Fix default markers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

interface TouristPosition {
  touristId: number;
  touristName: string;
  latitude: number;
  longitude: number;
  timestamp: string;
}

interface PositionSimulatorProps {
  userToken?: string;
}

// Map click handler for setting position
const MapClickHandler: React.FC<{ onPositionSet: (lat: number, lng: number) => void }> = ({ onPositionSet }) => {
  useMapEvents({
    click: (e) => {
      const { lat, lng } = e.latlng;
      onPositionSet(lat, lng);
    },
  });
  return null;
};

const PositionSimulator: React.FC<PositionSimulatorProps> = ({ userToken }) => {
  const [currentPosition, setCurrentPosition] = useState<TouristPosition | null>(null);
  const [center, setCenter] = useState<[number, number]>([44.7866, 20.4489]); // Belgrade coordinates
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Load current position on component mount
  useEffect(() => {
    loadCurrentPosition();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadCurrentPosition = async () => {
    try {
      const token = userToken || localStorage.getItem('token');
      if (!token) {
        setMessage('Please log in to use position simulator');
        return;
      }

      const response = await axios.get('http://localhost:8080/api/position/my-position', {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data) {
        setCurrentPosition(response.data);
        setCenter([response.data.latitude, response.data.longitude]);
        setMessage('Current position loaded');
      }
    } catch (error: any) {
      if (error.response?.status === 404) {
        setMessage('Position not set yet. Click on the map to set your location.');
      } else {
        console.error('Load position error:', error);
        setMessage('Error loading position');
      }
    }
  };

  const handlePositionSet = async (lat: number, lng: number) => {
    setIsLoading(true);
    try {
      const token = userToken || localStorage.getItem('token');
      if (!token) {
        setMessage('Please log in to set position');
        return;
      }

      const response = await axios.post('http://localhost:8080/api/position/update-position', {
        latitude: lat,
        longitude: lng
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setCurrentPosition(response.data.position);
      setMessage('Position updated successfully!');
    } catch (error: any) {
      console.error('Update position error:', error);
      setMessage(error.response?.data?.error || 'Error updating position');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPosition = async () => {
    setIsLoading(true);
    try {
      const token = userToken || localStorage.getItem('token');
      if (!token) {
        setMessage('Please log in to reset position');
        return;
      }

      await axios.delete('http://localhost:8080/api/position/my-position', {
        headers: { Authorization: `Bearer ${token}` }
      });

      setCurrentPosition(null);
      setMessage('Position reset successfully');
    } catch (error: any) {
      console.error('Reset position error:', error);
      setMessage(error.response?.data?.error || 'Error resetting position');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="position-simulator">
      <div className="simulator-header">
        <h2>Position Simulator</h2>
        <p>Click on the map to set your current location. This simulates GPS positioning for tour execution.</p>
        {message && (
          <div className={`message ${message.includes('Error') ? 'error' : 'success'}`}>
            {message}
          </div>
        )}
      </div>

      <div className="simulator-controls">
        <button onClick={loadCurrentPosition} disabled={isLoading}>
          Refresh Position
        </button>
        <button onClick={handleResetPosition} disabled={isLoading || !currentPosition}>
          Reset Position
        </button>
        {currentPosition && (
          <div className="current-position-info">
            <strong>Current Position:</strong>
            <br />
            Lat: {currentPosition.latitude.toFixed(6)}
            <br />
            Lng: {currentPosition.longitude.toFixed(6)}
            <br />
            Updated: {new Date(currentPosition.timestamp).toLocaleString()}
          </div>
        )}
      </div>

      <div className="simulator-map" style={{ height: '500px', margin: '20px 0' }}>
        <MapContainer
          center={center}
          zoom={13}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          
          <MapClickHandler onPositionSet={handlePositionSet} />
          
          {currentPosition && (
            <Marker
              position={[currentPosition.latitude, currentPosition.longitude]}
            >
              <Popup>
                <div>
                  <strong>Your Current Position</strong>
                  <br />
                  Lat: {currentPosition.latitude.toFixed(6)}
                  <br />
                  Lng: {currentPosition.longitude.toFixed(6)}
                  <br />
                  Updated: {new Date(currentPosition.timestamp).toLocaleString()}
                </div>
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>

      <div className="simulator-instructions">
        <h3>Instructions:</h3>
        <ul>
          <li>Click anywhere on the map to set your simulated position</li>
          <li>Your position will be used for tour execution and proximity detection</li>
          <li>The position updates in real-time and is stored on the server</li>
          <li>Use "Reset Position" to clear your location data</li>
        </ul>
      </div>
    </div>
  );
};

export default PositionSimulator;
