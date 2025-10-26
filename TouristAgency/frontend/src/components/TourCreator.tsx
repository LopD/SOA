import React, { useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import axios from 'axios';
import './TourCreator.css';

// Fix default markers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

interface KeyPoint {
  name: string;
  description: string;
  latitude: number;
  longitude: number;
  images?: File[];
}

interface TransportTime {
  type: 'walking' | 'bike' | 'car';
  minutes: number;
}

interface TourData {
  name: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tags: string[];
  price: number;
  keyPoints: KeyPoint[];
  transportTimes: TransportTime[];
}

const MapClickHandler: React.FC<{ onAddKeyPoint: (lat: number, lng: number) => void }> = ({ onAddKeyPoint }) => {
  useMapEvents({
    click: (e) => {
      const { lat, lng } = e.latlng;
      onAddKeyPoint(lat, lng);
    },
  });
  return null;
};

const TourCreator: React.FC = () => {
  const [tourData, setTourData] = useState<TourData>({
    name: '',
    description: '',
    difficulty: 'easy',
    tags: [],
    price: 0,
    keyPoints: [],
    transportTimes: []
  });
  
  const [currentKeyPoint, setCurrentKeyPoint] = useState<Partial<KeyPoint>>({});
  const [isAddingKeyPoint, setIsAddingKeyPoint] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [center] = useState<[number, number]>([44.7866, 20.4489]);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  const calculateTourDistance = (keyPoints: KeyPoint[]): number => {
    if (keyPoints.length < 2) return 0;
    
    let totalDistance = 0;
    for (let i = 1; i < keyPoints.length; i++) {
      totalDistance += calculateDistance(
        keyPoints[i-1].latitude, 
        keyPoints[i-1].longitude,
        keyPoints[i].latitude, 
        keyPoints[i].longitude
      );
    }
    return parseFloat(totalDistance.toFixed(2));
  };

  const calculateTransportTimes = (keyPoints: KeyPoint[]): TransportTime[] => {
    if (keyPoints.length < 2) return [];
    
    const totalDistance = calculateTourDistance(keyPoints);
    const walkingMinutes = Math.ceil((totalDistance / 5) * 60);
    const bikeMinutes = Math.ceil((totalDistance / 15) * 60);
    const carMinutes = Math.ceil((totalDistance / 30) * 60);
    
    return [
      { type: 'walking', minutes: walkingMinutes },
      { type: 'bike', minutes: bikeMinutes },
      { type: 'car', minutes: carMinutes }
    ];
  };

  const handleAddKeyPoint = (lat: number, lng: number) => {
    if (isAddingKeyPoint) {
      setCurrentKeyPoint(prev => ({
        ...prev,
        latitude: lat,
        longitude: lng
      }));
    }
  };

  const saveKeyPoint = async () => {
    if (currentKeyPoint.name && currentKeyPoint.description && 
        currentKeyPoint.latitude && currentKeyPoint.longitude) {
      
      const newKeyPoint: KeyPoint = {
        name: currentKeyPoint.name,
        description: currentKeyPoint.description,
        latitude: currentKeyPoint.latitude,
        longitude: currentKeyPoint.longitude,
        images: currentKeyPoint.images || []
      };

      setTourData(prev => {
        const updatedKeyPoints = [...prev.keyPoints, newKeyPoint];
        const transportTimes = calculateTransportTimes(updatedKeyPoints);
        
        return {
          ...prev,
          keyPoints: updatedKeyPoints,
          transportTimes: transportTimes
        };
      });

      setCurrentKeyPoint({});
      setIsAddingKeyPoint(false);
      setMessage('Key point added successfully!');
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const handleTagAdd = () => {
    if (tagInput.trim() && !tourData.tags.includes(tagInput.trim())) {
      setTourData(prev => ({
        ...prev,
        tags: [...prev.tags, tagInput.trim()]
      }));
      setTagInput('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTourData(prev => ({
      ...prev,
      tags: prev.tags.filter(tag => tag !== tagToRemove)
    }));
  };

  const removeKeyPoint = (index: number) => {
    setTourData(prev => {
      const updatedKeyPoints = prev.keyPoints.filter((_, i) => i !== index);
      const transportTimes = calculateTransportTimes(updatedKeyPoints);
      
      return {
        ...prev,
        keyPoints: updatedKeyPoints,
        transportTimes: transportTimes
      };
    });
  };

  const handleImageUpload = (files: FileList | null) => {
    if (files) {
      setCurrentKeyPoint(prev => ({
        ...prev,
        images: Array.from(files)
      }));
    }
  };

  const saveTour = async () => {
    if (!tourData.name || !tourData.description || !tourData.difficulty || tourData.tags.length === 0) {
      setMessage('Please fill all required fields: name, description, difficulty, and tags');
      return;
    }
    
    if (tourData.keyPoints.length < 2) {
      setMessage('Tour must have at least 2 key points to be published');
      return;
    }

    setIsLoading(true);
    try {
      const token = localStorage.getItem('token');
      
      const tourRequestData = {
        name: tourData.name,
        description: tourData.description,
        difficulty: tourData.difficulty,
        price: tourData.price,
        tags: tourData.tags,
        transportTimes: tourData.transportTimes
      };

      const response = await axios.post('http://localhost:8080/api/tours', tourRequestData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.data && response.data.tour && (response.data.tour.id || response.data.tour._id)) {
        const tourId = response.data.tour.id || response.data.tour._id;
        
        for (let i = 0; i < tourData.keyPoints.length; i++) {
          const keyPoint = tourData.keyPoints[i];
          
          const keypointFormData = new FormData();
          keypointFormData.append('name', keyPoint.name);
          keypointFormData.append('description', keyPoint.description);
          keypointFormData.append('latitude', keyPoint.latitude.toString());
          keypointFormData.append('longitude', keyPoint.longitude.toString());
          keypointFormData.append('order', i.toString());
          
          if (keyPoint.images && keyPoint.images.length > 0) {
            keypointFormData.append('image', keyPoint.images[0]);
          }
          
          await axios.post(`http://localhost:8080/api/tours/${tourId}/keypoints`, keypointFormData, {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'multipart/form-data'
            }
          });
        }
      }

      setMessage('Tour created successfully!');
      setTourData({
        name: '',
        description: '',
        difficulty: 'easy',
        tags: [],
        price: 0,
        keyPoints: [],
        transportTimes: []
      });
    } catch (error: any) {
      console.error('Error creating tour:', error);
      setMessage(error.response?.data?.error || 'Error creating tour');
    } finally {
      setIsLoading(false);
      setTimeout(() => setMessage(''), 5000);
    }
  };

  const tourDistance = calculateTourDistance(tourData.keyPoints);

  return (
    <div className="creator-container">
      <div className="creator-hero">
        <h1 className="creator-title">
          <span className="creator-icon">✨</span>
          Create New Tour
        </h1>
        <p className="creator-subtitle">Design an amazing travel experience</p>
      </div>

      {message && (
        <div className={`notification ${message.includes('Error') || message.includes('Please') ? 'notification-error' : 'notification-success'}`}>
          <span className="notification-icon">{message.includes('Error') || message.includes('Please') ? '⚠️' : '✓'}</span>
          <span className="notification-text">{message}</span>
        </div>
      )}

      <div className="creator-grid">
        {/* Left Column - Form */}
        <div className="form-column">
          <div className="form-card">
            <div className="card-header">
              <h3 className="card-title">
                <span className="card-icon">📋</span>
                Tour Details
              </h3>
            </div>
            <div className="card-body">
              <div className="form-field">
                <label className="field-label">
                  Tour Name <span className="required">*</span>
                </label>
                <input
                  type="text"
                  className="field-input"
                  value={tourData.name}
                  onChange={(e) => setTourData(prev => ({...prev, name: e.target.value}))}
                  placeholder="Enter tour name"
                />
              </div>

              <div className="form-field">
                <label className="field-label">
                  Description <span className="required">*</span>
                </label>
                <textarea
                  className="field-textarea"
                  value={tourData.description}
                  onChange={(e) => setTourData(prev => ({...prev, description: e.target.value}))}
                  placeholder="Describe this tour..."
                  rows={4}
                />
              </div>

              <div className="form-row-split">
                <div className="form-field">
                  <label className="field-label">Difficulty</label>
                  <select
                    className="field-select"
                    value={tourData.difficulty}
                    onChange={(e) => setTourData(prev => ({...prev, difficulty: e.target.value as any}))}
                  >
                    <option value="easy">🟢 Easy</option>
                    <option value="medium">🟡 Medium</option>
                    <option value="hard">🔴 Hard</option>
                  </select>
                </div>

                <div className="form-field">
                  <label className="field-label">Price (€)</label>
                  <input
                    type="number"
                    className="field-input"
                    min="0"
                    step="0.01"
                    value={tourData.price}
                    onChange={(e) => setTourData(prev => ({...prev, price: parseFloat(e.target.value) || 0}))}
                  />
                </div>
              </div>

              <div className="form-field">
                <label className="field-label">
                  Tags <span className="required">*</span>
                </label>
                <div className="tag-input-wrapper">
                  <input
                    type="text"
                    className="field-input"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    placeholder="Add tags (nature, adventure, etc.)"
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleTagAdd())}
                  />
                  <button type="button" className="tag-add-btn" onClick={handleTagAdd}>
                    <span>+</span>
                  </button>
                </div>
                <div className="tags-list">
                  {tourData.tags.map(tag => (
                    <span key={tag} className="tag-chip">
                      {tag}
                      <button type="button" className="tag-remove" onClick={() => removeTag(tag)}>×</button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {tourData.keyPoints.length > 0 && (
            <div className="form-card">
              <div className="card-header">
                <h3 className="card-title">
                  <span className="card-icon">📍</span>
                  Key Points ({tourData.keyPoints.length})
                </h3>
                {tourDistance > 0 && (
                  <span className="distance-badge">
                    🏃 {tourDistance} km
                  </span>
                )}
              </div>
              <div className="card-body">
                <div className="keypoints-list">
                  {tourData.keyPoints.map((keyPoint, index) => (
                    <div key={index} className="keypoint-card">
                      <div className="keypoint-number">{index + 1}</div>
                      <div className="keypoint-content">
                        <h4 className="keypoint-name">{keyPoint.name}</h4>
                        <p className="keypoint-desc">{keyPoint.description}</p>
                        <small className="keypoint-coords">
                          📍 {keyPoint.latitude.toFixed(4)}, {keyPoint.longitude.toFixed(4)}
                        </small>
                      </div>
                      <button className="keypoint-remove" onClick={() => removeKeyPoint(index)}>
                        🗑️
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tourData.transportTimes.length > 0 && (
            <div className="form-card">
              <div className="card-header">
                <h3 className="card-title">
                  <span className="card-icon">⏱️</span>
                  Travel Times
                </h3>
              </div>
              <div className="card-body">
                <p className="info-hint">Auto-calculated based on key point distances</p>
                <div className="transport-list">
                  {tourData.transportTimes.map((transport, index) => (
                    <div key={index} className="transport-card">
                      <span className="transport-icon">
                        {transport.type === 'walking' ? '🚶' : transport.type === 'bike' ? '🚴' : '🚗'}
                      </span>
                      <span className="transport-type">
                        {transport.type === 'walking' ? 'Walking' : transport.type === 'bike' ? 'Cycling' : 'Driving'}
                      </span>
                      <span className="transport-time">{transport.minutes} min</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column - Map */}
        <div className="map-column">
          <div className="map-card-main">
            <div className="map-card-header">
              <h3 className="map-card-title">
                <span className="map-icon">🗺️</span>
                Interactive Map
              </h3>
              <button 
                className={`add-point-btn ${isAddingKeyPoint ? 'active' : ''}`}
                onClick={() => setIsAddingKeyPoint(!isAddingKeyPoint)}
              >
                {isAddingKeyPoint ? '✕ Cancel' : '+ Add Point'}
              </button>
            </div>

            <div className="map-wrapper-main">
              <MapContainer
                center={center}
                zoom={13}
                scrollWheelZoom={true}
                style={{ height: '100%', width: '100%', minHeight: '450px' }}
              >
                <TileLayer
                  attribution='&copy; OpenStreetMap'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapClickHandler onAddKeyPoint={handleAddKeyPoint} />
                
                {tourData.keyPoints.map((keyPoint, index) => (
                  <Marker
                    key={index}
                    position={[keyPoint.latitude, keyPoint.longitude]}
                  >
                    <Popup>
                      <div className="map-popup">
                        <strong>{index + 1}. {keyPoint.name}</strong>
                        <p>{keyPoint.description}</p>
                      </div>
                    </Popup>
                  </Marker>
                ))}
                
                {tourData.keyPoints.length > 1 && (
                  <Polyline
                    positions={tourData.keyPoints.map(kp => [kp.latitude, kp.longitude])}
                    color="#f59e0b"
                    weight={4}
                    opacity={0.7}
                  />
                )}
                
                {currentKeyPoint.latitude && currentKeyPoint.longitude && (
                  <Marker
                    position={[currentKeyPoint.latitude, currentKeyPoint.longitude]}
                  >
                    <Popup>New Key Point</Popup>
                  </Marker>
                )}
              </MapContainer>
            </div>

            {isAddingKeyPoint && currentKeyPoint.latitude && (
              <div className="keypoint-form">
                <h4 className="form-subtitle">📍 New Key Point</h4>
                <div className="form-field">
                  <label className="field-label">Name *</label>
                  <input
                    type="text"
                    className="field-input"
                    value={currentKeyPoint.name || ''}
                    onChange={(e) => setCurrentKeyPoint(prev => ({...prev, name: e.target.value}))}
                    placeholder="Point of interest name"
                  />
                </div>
                <div className="form-field">
                  <label className="field-label">Description *</label>
                  <textarea
                    className="field-textarea"
                    value={currentKeyPoint.description || ''}
                    onChange={(e) => setCurrentKeyPoint(prev => ({...prev, description: e.target.value}))}
                    placeholder="Describe this location"
                    rows={3}
                  />
                </div>
                <div className="form-field">
                  <label className="field-label">Images</label>
                  <input
                    type="file"
                    className="file-input"
                    multiple
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e.target.files)}
                  />
                </div>
                <div className="form-actions-row">
                  <button className="btn-save" onClick={saveKeyPoint}>
                    💾 Save Point
                  </button>
                  <button className="btn-cancel" onClick={() => {setCurrentKeyPoint({}); setIsAddingKeyPoint(false);}}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="creator-actions">
        <button 
          className="btn-create-tour"
          onClick={saveTour} 
          disabled={isLoading || !tourData.name || !tourData.description || tourData.keyPoints.length < 2}
        >
          {isLoading ? '⏳ Creating Tour...' : '🚀 Create Tour'}
        </button>
      </div>
    </div>
  );
};

export default TourCreator;