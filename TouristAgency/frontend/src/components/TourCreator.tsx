import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents } from 'react-leaflet';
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
  const [center] = useState<[number, number]>([44.7866, 20.4489]); // Belgrade coordinates
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [routeCoordinates, setRouteCoordinates] = useState<[number, number][]>([]);
  const [tourDistance, setTourDistance] = useState<number>(0);

  // Haversine formula for calculating distance between two points
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Earth's radius in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c; // Distance in kilometers
  };

  // Calculate total tour distance from key points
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
        
        // Update route coordinates for map drawing (point 13)
        const coordinates: [number, number][] = updatedKeyPoints.map(kp => [kp.latitude, kp.longitude]);
        setRouteCoordinates(coordinates);
        
        // Calculate and display distance (point 15)
        const distance = calculateTourDistance(updatedKeyPoints);
        setTourDistance(distance);
        console.log(`📏 Tour distance updated: ${distance} km`);
        
        // Automatically calculate transport times
        const transportTimes = calculateTransportTimes(updatedKeyPoints);
        console.log(`🚶 Transport times calculated:`, transportTimes);
        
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
      
      // Update route coordinates for map drawing
      const coordinates: [number, number][] = updatedKeyPoints.map(kp => [kp.latitude, kp.longitude]);
      setRouteCoordinates(coordinates);
      
      // Recalculate distance
      const distance = calculateTourDistance(updatedKeyPoints);
      setTourDistance(distance);
      console.log(`📏 Tour distance recalculated: ${distance} km`);
      
      // Recalculate transport times
      const transportTimes = calculateTransportTimes(updatedKeyPoints);
      console.log(`🚶 Transport times recalculated:`, transportTimes);
      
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

  // Automatically calculate transport times based on distance between key points
  const calculateTransportTimes = (keyPoints: KeyPoint[]): TransportTime[] => {
    if (keyPoints.length < 2) return [];
    
    let totalDistance = 0;
    for (let i = 1; i < keyPoints.length; i++) {
      totalDistance += calculateDistance(
        keyPoints[i-1].latitude, 
        keyPoints[i-1].longitude,
        keyPoints[i].latitude, 
        keyPoints[i].longitude
      );
    }
    
    // Calculate times based on average speeds:
    // Walking: 5 km/h, Bike: 15 km/h, Car: 30 km/h (city driving)
    const walkingMinutes = Math.ceil((totalDistance / 5) * 60);
    const bikeMinutes = Math.ceil((totalDistance / 15) * 60);
    const carMinutes = Math.ceil((totalDistance / 30) * 60);
    
    return [
      { type: 'walking', minutes: walkingMinutes },
      { type: 'bike', minutes: bikeMinutes },
      { type: 'car', minutes: carMinutes }
    ];
  };

  const saveTour = async () => {
    // Validation according to specification point 15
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
      
      // Prepare JSON data for the API
      const tourRequestData = {
        name: tourData.name,
        description: tourData.description,
        difficulty: tourData.difficulty,
        price: tourData.price,
        tags: tourData.tags,
        transportTimes: tourData.transportTimes
        // Note: keyPoints are added in a separate step after tour creation
      };

      const response = await axios.post('http://localhost:8080/api/tours', tourRequestData, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      // If tour was created successfully, add keypoints
      if (response.data && response.data.tour && (response.data.tour.id || response.data.tour._id)) {
        const tourId = response.data.tour.id || response.data.tour._id;
        
        // Add each keypoint to the created tour
        console.log(`🗝️ Adding ${tourData.keyPoints.length} keypoints to tour ${tourId}`);
        for (let i = 0; i < tourData.keyPoints.length; i++) {
          const keyPoint = tourData.keyPoints[i];
          console.log(`🗝️ Adding keypoint ${i + 1}:`, keyPoint);
          
          const keypointFormData = new FormData();
          
          keypointFormData.append('name', keyPoint.name);
          keypointFormData.append('description', keyPoint.description);
          keypointFormData.append('latitude', keyPoint.latitude.toString());
          keypointFormData.append('longitude', keyPoint.longitude.toString());
          keypointFormData.append('order', i.toString());
          
          // Add image if present
          if (keyPoint.images && keyPoint.images.length > 0) {
            console.log(`🖼️ Adding image for keypoint: ${keyPoint.images[0].name}`);
            keypointFormData.append('image', keyPoint.images[0]); // Only first image for now
          }
          
          try {
            const keypointResponse = await axios.post(`http://localhost:8080/api/tours/${tourId}/keypoints`, keypointFormData, {
              headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'multipart/form-data'
              }
            });
            console.log(`✅ Keypoint ${i + 1} added successfully:`, keypointResponse.data);
          } catch (keypointError: any) {
            console.error(`❌ Error adding keypoint ${i + 1}:`, keypointError.response?.data || keypointError.message);
            throw keypointError; // Re-throw to be caught by outer try-catch
          }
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

  return (
    <div className="tour-creator">
      <h2>Create New Tour</h2>
      
      {message && <div className={`message ${message.includes('Error') || message.includes('Please') ? 'error' : 'success'}`}>{message}</div>}
      
      <div className="tour-form">
        <div className="form-section">
          <h3>Tour Details</h3>
          <div className="form-group">
            <label>Tour Name *</label>
            <input
              type="text"
              value={tourData.name}
              onChange={(e) => setTourData(prev => ({...prev, name: e.target.value}))}
              placeholder="Enter tour name"
              required
            />
          </div>
          
          <div className="form-group">
            <label>Description *</label>
            <textarea
              value={tourData.description}
              onChange={(e) => setTourData(prev => ({...prev, description: e.target.value}))}
              placeholder="Describe your tour"
              rows={4}
              required
            />
          </div>
          
          <div className="form-row">
            <div className="form-group">
              <label>Difficulty</label>
              <select
                value={tourData.difficulty}
                onChange={(e) => setTourData(prev => ({...prev, difficulty: e.target.value as 'easy' | 'medium' | 'hard'}))}
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            
            <div className="form-group">
              <label>Price (€)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={tourData.price}
                onChange={(e) => setTourData(prev => ({...prev, price: parseFloat(e.target.value) || 0}))}
              />
            </div>
          </div>
          
          <div className="form-group">
            <label>Tags</label>
            <div className="tag-input">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                placeholder="Add tags (nature, adventure, etc.)"
                onKeyPress={(e) => e.key === 'Enter' && handleTagAdd()}
              />
              <button type="button" onClick={handleTagAdd}>Add Tag</button>
            </div>
            <div className="tags">
              {tourData.tags.map(tag => (
                <span key={tag} className="tag">
                  {tag}
                  <button type="button" onClick={() => removeTag(tag)}>×</button>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="form-section">
          <h3>Map & Key Points *</h3>
          <p className="help-text">Click on the map to add key points to your tour</p>
          
          <div className="map-container">
            <MapContainer
              center={center}
              zoom={13}
              style={{ height: '400px', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapClickHandler onAddKeyPoint={handleAddKeyPoint} />
              
              {tourData.keyPoints.map((keyPoint, index) => (
                <Marker
                  key={index}
                  position={[keyPoint.latitude, keyPoint.longitude]}
                >
                  <Popup>
                    <div>
                      <strong>{keyPoint.name}</strong>
                      <p>{keyPoint.description}</p>
                      <button onClick={() => removeKeyPoint(index)}>Remove</button>
                    </div>
                  </Popup>
                </Marker>
              ))}
              
              {currentKeyPoint.latitude && currentKeyPoint.longitude && (
                <Marker
                  position={[currentKeyPoint.latitude, currentKeyPoint.longitude]}
                >
                  <Popup>
                    <div>New Key Point</div>
                  </Popup>
                </Marker>
              )}
            </MapContainer>
          </div>

          <div className="key-point-controls">
            <button 
              type="button" 
              className={`add-keypoint-btn ${isAddingKeyPoint ? 'active' : ''}`}
              onClick={() => setIsAddingKeyPoint(!isAddingKeyPoint)}
            >
              {isAddingKeyPoint ? 'Cancel Adding' : 'Add Key Point'}
            </button>
          </div>

          {isAddingKeyPoint && currentKeyPoint.latitude && (
            <div className="key-point-form">
              <h4>New Key Point</h4>
              <div className="form-group">
                <label>Name *</label>
                <input
                  type="text"
                  value={currentKeyPoint.name || ''}
                  onChange={(e) => setCurrentKeyPoint(prev => ({...prev, name: e.target.value}))}
                  placeholder="Key point name"
                />
              </div>
              <div className="form-group">
                <label>Description *</label>
                <textarea
                  value={currentKeyPoint.description || ''}
                  onChange={(e) => setCurrentKeyPoint(prev => ({...prev, description: e.target.value}))}
                  placeholder="Describe this location"
                  rows={3}
                />
              </div>
              <div className="form-group">
                <label>Images</label>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => handleImageUpload(e.target.files)}
                />
              </div>
              <div className="form-actions">
                <button type="button" onClick={saveKeyPoint}>Save Key Point</button>
                <button type="button" onClick={() => {setCurrentKeyPoint({}); setIsAddingKeyPoint(false);}}>Cancel</button>
              </div>
            </div>
          )}
        </div>

        <div className="key-points-list">
          <div className="keypoints-header">
            <h4>Key Points ({tourData.keyPoints.length})</h4>
            {tourDistance > 0 && (
              <div className="tour-distance">
                📏 Total Distance: <strong>{tourDistance} km</strong>
              </div>
            )}
          </div>
          {tourData.keyPoints.map((keyPoint, index) => (
            <div key={index} className="key-point-item">
              <div className="key-point-info">
                <strong>{keyPoint.name}</strong>
                <p>{keyPoint.description}</p>
                <small>Lat: {keyPoint.latitude.toFixed(6)}, Lng: {keyPoint.longitude.toFixed(6)}</small>
              </div>
              <button onClick={() => removeKeyPoint(index)} className="remove-btn">Remove</button>
            </div>
          ))}
        </div>

        {tourData.transportTimes.length > 0 && (
          <div className="transport-times-section">
            <h4>Estimated Transport Times</h4>
            <p className="info-note">ℹ️ Automatically calculated based on key point distances</p>
            
            {tourData.transportTimes.map((transport, index) => (
              <div key={index} className="transport-item readonly">
                <span className="transport-info">
                  <strong>{transport.type === 'walking' ? '🚶 Walking' : transport.type === 'bike' ? '🚴 Bike' : '🚗 Car'}</strong>
                  : {transport.minutes} minutes
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="form-actions">
          <button 
            onClick={saveTour} 
            disabled={isLoading || !tourData.name || !tourData.description || tourData.keyPoints.length < 2}
            className="save-tour-btn"
          >
            {isLoading ? 'Creating Tour...' : 'Create Tour'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TourCreator;