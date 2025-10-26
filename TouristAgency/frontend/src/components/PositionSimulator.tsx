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
      setTimeout(() => setMessage(''), 3000);
    } catch (error: any) {
      console.error('Update position error:', error);
      setMessage(error.response?.data?.error || 'Error updating position');
      setTimeout(() => setMessage(''), 3000);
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
      setTimeout(() => setMessage(''), 3000);
    } catch (error: any) {
      console.error('Reset position error:', error);
      setMessage(error.response?.data?.error || 'Error resetting position');
      setTimeout(() => setMessage(''), 3000);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="position-container">
      <div className="position-hero">
        <div className="hero-content">
          <h1 className="hero-title">
            <span className="hero-icon">📍</span>
            Position Simulator
          </h1>
          <p className="hero-subtitle">Simulate your GPS location for tour navigation and execution</p>
        </div>
      </div>

      {message && (
        <div className={`notification ${message.includes('Error') ? 'notification-error' : 'notification-success'}`}>
          <span className="notification-icon">{message.includes('Error') ? '⚠️' : '✓'}</span>
          <span className="notification-text">{message}</span>
        </div>
      )}

      <div className="position-layout">
        {/* Left Panel - Info & Controls */}
        <div className="position-sidebar">
          <div className="info-card">
            <div className="card-header">
              <h3 className="card-title">
                <span className="card-icon">ℹ️</span>
                Current Status
              </h3>
            </div>
            <div className="card-body">
              {currentPosition ? (
                <div className="position-info">
                  <div className="info-row">
                    <span className="info-label">Status</span>
                    <span className="info-value active">
                      <span className="status-dot"></span>
                      Active
                    </span>
                  </div>
                  <div className="info-row">
                    <span className="info-label">Latitude</span>
                    <span className="info-value">{currentPosition.latitude.toFixed(6)}°</span>
                  </div>
                  <div className="info-row">
                    <span className="info-label">Longitude</span>
                    <span className="info-value">{currentPosition.longitude.toFixed(6)}°</span>
                  </div>
                  <div className="info-row">
                    <span className="info-label">Last Updated</span>
                    <span className="info-value">
                      {new Date(currentPosition.timestamp).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="no-position-state">
                  <div className="no-position-icon">📍</div>
                  <p className="no-position-text">No position set</p>
                  <p className="no-position-hint">Click on the map to set your location</p>
                </div>
              )}
            </div>
          </div>

          <div className="controls-card">
            <div className="card-header">
              <h3 className="card-title">
                <span className="card-icon">🎮</span>
                Controls
              </h3>
            </div>
            <div className="card-body">
              <div className="control-buttons">
                <button 
                  className="control-btn refresh-btn"
                  onClick={loadCurrentPosition} 
                  disabled={isLoading}
                >
                  <span className="btn-icon">🔄</span>
                  <span className="btn-text">Refresh Position</span>
                </button>
                
                <button 
                  className="control-btn reset-btn"
                  onClick={handleResetPosition} 
                  disabled={isLoading || !currentPosition}
                >
                  <span className="btn-icon">🗑️</span>
                  <span className="btn-text">Reset Position</span>
                </button>
              </div>
            </div>
          </div>

          {/* <div className="instructions-card">
            <div className="card-header">
              <h3 className="card-title">
                <span className="card-icon">💡</span>
                How It Works
              </h3>
            </div>
            <div className="card-body">
              <ul className="instructions-list">
                <li className="instruction-item">
                  <span className="instruction-number">1</span>
                  <span className="instruction-text">Click anywhere on the map to set your simulated GPS position</span>
                </li>
                <li className="instruction-item">
                  <span className="instruction-number">2</span>
                  <span className="instruction-text">Your position is used for tour execution and proximity tracking</span>
                </li>
                <li className="instruction-item">
                  <span className="instruction-number">3</span>
                  <span className="instruction-text">Position updates are stored in real-time on the server</span>
                </li>
                <li className="instruction-item">
                  <span className="instruction-number">4</span>
                  <span className="instruction-text">Use "Reset Position" to clear your location data</span>
                </li>
              </ul>
            </div>
          </div> */}
        </div>

        {/* Right Panel - Map */}
        <div className="map-panel">
          <div className="map-card">
            <div className="map-header">
              <h3 className="map-title">
                <span className="map-icon">🗺️</span>
                Interactive Map
              </h3>
              <div className="map-hint">
                <span className="hint-icon">👆</span>
                Click to set position
              </div>
            </div>
            
            <div className="map-wrapper">
              <MapContainer
                center={center}
                zoom={13}
                scrollWheelZoom={true}
                style={{ height: '100%', width: '100%', minHeight: '550px' }}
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
                      <div className="position-popup">
                        <strong className="popup-title">📍 Your Current Position</strong>
                        <div className="popup-info">
                          <div className="popup-row">
                            <span className="popup-label">Latitude:</span>
                            <span className="popup-value">{currentPosition.latitude.toFixed(6)}°</span>
                          </div>
                          <div className="popup-row">
                            <span className="popup-label">Longitude:</span>
                            <span className="popup-value">{currentPosition.longitude.toFixed(6)}°</span>
                          </div>
                          <div className="popup-row">
                            <span className="popup-label">Updated:</span>
                            <span className="popup-value">
                              {new Date(currentPosition.timestamp).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                )}
              </MapContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PositionSimulator;