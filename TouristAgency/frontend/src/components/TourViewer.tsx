import React, { useState, useEffect } from 'react';
// Updated: Tour management features for guides
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import axios from 'axios';
import './TourViewer.css';

// Fix default markers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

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

// Calculate distances between consecutive keypoints
const calculateKeyPointDistances = (keyPoints: KeyPoint[]): number[] => {
  if (keyPoints.length < 2) return [];
  
  const distances = [];
  for (let i = 1; i < keyPoints.length; i++) {
    const distance = calculateDistance(
      keyPoints[i-1].latitude, 
      keyPoints[i-1].longitude,
      keyPoints[i].latitude, 
      keyPoints[i].longitude
    );
    distances.push(parseFloat(distance.toFixed(2)));
  }
  return distances;
};

// Calculate transport time based on distance and transport type
const calculateTransportTime = (distanceKm: number, transportType: 'walking' | 'bike' | 'car'): number => {
  // Average speeds in km/h
  const speeds = {
    walking: 5,    // 5 km/h
    bike: 15,      // 15 km/h  
    car: 30        // 30 km/h (city driving with stops)
  };
  
  const timeHours = distanceKm / speeds[transportType];
  const timeMinutes = Math.ceil(timeHours * 60); // Round up to nearest minute
  
  return timeMinutes;
};

// Generate transport times for all transport types based on total distance
const generateTransportTimes = (totalDistanceKm: number): TransportTime[] => {
  if (totalDistanceKm === 0) return [];
  
  return [
    { type: 'walking', minutes: calculateTransportTime(totalDistanceKm, 'walking') },
    { type: 'bike', minutes: calculateTransportTime(totalDistanceKm, 'bike') },
    { type: 'car', minutes: calculateTransportTime(totalDistanceKm, 'car') }
  ];
};

// Map click handler component for adding keypoints
const MapClickHandler: React.FC<{ onAddKeyPoint: (lat: number, lng: number) => void }> = ({ onAddKeyPoint }) => {
  useMapEvents({
    click: (e) => {
      const { lat, lng } = e.latlng;
      onAddKeyPoint(lat, lng);
    },
  });
  return null;
};

interface KeyPoint {
  _id?: string;
  name: string;
  description: string;
  latitude: number;
  longitude: number;
  images?: string[];
  order: number;
}

interface Review {
  _id: string;
  userId: number;
  userName: string;
  user_name: string;
  tourist_name: string;
  rating: number;
  comment: string;
  images: string[];
  createdAt: string;
  created_at: string;
}

interface TransportTime {
  type: 'walking' | 'bike' | 'car';
  minutes: number;
}

interface Tour {
  _id: string;
  name: string;
  description: string;
  difficulty: string;
  tags: string[];
  status: string;
  price: number;
  authorId: number;
  authorName: string;
  keyPoints: KeyPoint[];
  reviews: Review[];
  averageRating: number;
  transportTimes: TransportTime[];
  distanceKm?: number;
  createdAt: string;
  updatedAt: string;
}

interface UserPosition {
  userId: number;
  tourId: string;
  latitude: number;
  longitude: number;
  timestamp: string;
}

interface TourEditFormProps {
  tour: Tour;
  onSave: (tour: any) => void;
  onCancel: () => void;
}


const TourEditForm: React.FC<TourEditFormProps> = ({ tour, onSave, onCancel }) => {
  const [formData, setFormData] = useState({
    id: tour._id,
    name: tour.name,
    description: tour.description,
    difficulty: tour.difficulty,
    price: tour.price,
    tags: tour.tags.join(', '),
    keyPoints: tour.keyPoints || [],
    transportTimes: tour.transportTimes || []
  });
  const [newKeyPoint, setNewKeyPoint] = useState<Partial<KeyPoint>>({});
  const [isAddingKeyPoint, setIsAddingKeyPoint] = useState(false);
  const [editingKeyPoint, setEditingKeyPoint] = useState<{index: number, keypoint: KeyPoint} | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [mapCenter] = useState<[number, number]>([44.7866, 20.4489]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'price' ? parseFloat(value) || 0 : value
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const tagsArray = formData.tags.split(',').map(tag => tag.trim()).filter(tag => tag);
    
    // Auto-generate transport times based on keypoints distance
    const totalDistance = calculateTourDistance(formData.keyPoints);
    const autoTransportTimes = totalDistance > 0 ? generateTransportTimes(totalDistance) : [];
    
    onSave({
      ...formData,
      tags: tagsArray,
      transportTimes: autoTransportTimes
    });
  };

  const addKeyPoint = () => {
    if (newKeyPoint.name && newKeyPoint.description && 
        newKeyPoint.latitude !== undefined && newKeyPoint.longitude !== undefined) {
      const keyPoint: KeyPoint = {
        name: newKeyPoint.name,
        description: newKeyPoint.description,
        latitude: newKeyPoint.latitude,
        longitude: newKeyPoint.longitude,
        order: formData.keyPoints.length
      };
      
      setFormData(prev => ({
        ...prev,
        keyPoints: [...prev.keyPoints, keyPoint]
      }));
      
      setNewKeyPoint({});
      setIsAddingKeyPoint(false);
      console.log('✅ New keypoint added to edit form:', keyPoint);
    }
  };

  const removeKeyPoint = (index: number) => {
    setFormData(prev => ({
      ...prev,
      keyPoints: prev.keyPoints.filter((_, i) => i !== index)
    }));
  };

  const startEditKeyPoint = (index: number) => {
    setEditingKeyPoint({
      index,
      keypoint: { ...formData.keyPoints[index] }
    });
  };

  const saveEditKeyPoint = () => {
    if (editingKeyPoint) {
      setFormData(prev => ({
        ...prev,
        keyPoints: prev.keyPoints.map((kp, i) => 
          i === editingKeyPoint.index ? editingKeyPoint.keypoint : kp
        )
      }));
      setEditingKeyPoint(null);
    }
  };

  const addTransportTime = (type: 'walking' | 'bike' | 'car', minutes: number) => {
    if (minutes > 0) {
      setFormData(prev => ({
        ...prev,
        transportTimes: [...prev.transportTimes, { type, minutes }]
      }));
    }
  };

  const removeTransportTime = (index: number) => {
    setFormData(prev => ({
      ...prev,
      transportTimes: prev.transportTimes.filter((_, i) => i !== index)
    }));
  };

  const handleMapClick = (lat: number, lng: number) => {
    if (isAddingKeyPoint) {
      setNewKeyPoint(prev => ({
        ...prev,
        latitude: lat,
        longitude: lng
      }));
      console.log('🗺️ Map clicked - set coordinates for NEW keypoint:', { lat, lng });
      return;
    }

    if (editingKeyPoint) {
      setEditingKeyPoint(prev => prev ? ({
        ...prev,
        keypoint: { ...prev.keypoint, latitude: lat, longitude: lng }
      }) : null);
      console.log('🗺️ Map clicked - updated coordinates for EDITING keypoint:', { lat, lng });
    }
  };

  return (
    <div className="tour-edit-form">
      <div className="edit-form-header">
        <h3>Edit Tour: {tour.name}</h3>
        <button className="btn-cancel" onClick={onCancel}>✕ Cancel</button>
      </div>
      
      <form onSubmit={handleSubmit} className="edit-form">
        <div className="form-group">
          <label htmlFor="name">Tour Name:</label>
          <input
            id="name"
            name="name"
            type="text"
            value={formData.name}
            onChange={handleChange}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="description">Description:</label>
          <textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            rows={4}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="difficulty">Difficulty:</label>
          <select
            id="difficulty"
            name="difficulty"
            value={formData.difficulty}
            onChange={handleChange}
            required
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="price">Price (RSD):</label>
          <input
            id="price"
            name="price"
            type="number"
            value={formData.price}
            onChange={handleChange}
            min="0"
            step="50"
          />
        </div>

        <div className="form-group">
          <label htmlFor="tags">Tags (comma separated):</label>
          <input
            id="tags"
            name="tags"
            type="text"
            value={formData.tags}
            onChange={handleChange}
            placeholder="e.g. history, walking, culture"
          />
        </div>

        {/* Key Points Section */}
        <div className="keypoints-section">
          <div style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
            <h4>Key Points ({formData.keyPoints.length})</h4>
            <button type="button" onClick={() => setShowMap(!showMap)} className="btn-show-map">
              {showMap ? 'Hide Map' : 'Show Map'}
            </button>
          </div>
          
          {formData.keyPoints.map((keyPoint, index) => (
            <div key={index} className="keypoint-item">
              {editingKeyPoint?.index === index ? (
                <div className="edit-keypoint-form">
                  <input
                    type="text"
                    value={editingKeyPoint.keypoint.name}
                    onChange={(e) => setEditingKeyPoint(prev => prev ? {
                      ...prev,
                      keypoint: { ...prev.keypoint, name: e.target.value }
                    } : null)}
                    placeholder="Keypoint name"
                  />
                  <textarea
                    value={editingKeyPoint.keypoint.description}
                    onChange={(e) => setEditingKeyPoint(prev => prev ? {
                      ...prev,
                      keypoint: { ...prev.keypoint, description: e.target.value }
                    } : null)}
                    placeholder="Description"
                    rows={2}
                  />
                  <div className="coordinates">
                    <input
                      type="number"
                      step="0.000001"
                      value={editingKeyPoint.keypoint.latitude}
                      onChange={(e) => setEditingKeyPoint(prev => prev ? {
                        ...prev,
                        keypoint: { ...prev.keypoint, latitude: parseFloat(e.target.value) }
                      } : null)}
                      placeholder="Latitude"
                    />
                    <input
                      type="number"
                      step="0.000001"
                      value={editingKeyPoint.keypoint.longitude}
                      onChange={(e) => setEditingKeyPoint(prev => prev ? {
                        ...prev,
                        keypoint: { ...prev.keypoint, longitude: parseFloat(e.target.value) }
                      } : null)}
                      placeholder="Longitude"
                    />
                  </div>
                  <div className="keypoint-actions">
                    <button type="button" onClick={saveEditKeyPoint} className="btn-save">Save</button>
                    <button type="button" onClick={() => setEditingKeyPoint(null)} className="btn-cancel">Cancel</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="keypoint-info">
                    <strong>{keyPoint.name}</strong>
                    <p>{keyPoint.description}</p>
                    <small>Lat: {keyPoint.latitude}, Lng: {keyPoint.longitude}</small>
                  </div>
                  <div className="keypoint-buttons">
                    <button type="button" onClick={() => startEditKeyPoint(index)} className="btn-edit">
                      Edit
                    </button>
                    <button type="button" onClick={() => removeKeyPoint(index)} className="btn-remove">
                      Remove
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
          
          {isAddingKeyPoint && (
            <div className="add-keypoint-form">
              <input
                type="text"
                placeholder="Key point name"
                value={newKeyPoint.name || ''}
                onChange={(e) => setNewKeyPoint(prev => ({...prev, name: e.target.value}))}
              />
              <textarea
                placeholder="Description"
                value={newKeyPoint.description || ''}
                onChange={(e) => setNewKeyPoint(prev => ({...prev, description: e.target.value}))}
                rows={2}
              />
              <div className="coordinates">
                <input
                  type="number"
                  step="0.000001"
                  placeholder="Latitude (click map to set)"
                  value={newKeyPoint.latitude || ''}
                  onChange={(e) => setNewKeyPoint(prev => ({...prev, latitude: parseFloat(e.target.value)}))}
                  style={{backgroundColor: newKeyPoint.latitude ? '#e8f5e8' : 'white'}}
                />
                <input
                  type="number"
                  step="0.000001"
                  placeholder="Longitude (click map to set)"
                  value={newKeyPoint.longitude || ''}
                  onChange={(e) => setNewKeyPoint(prev => ({...prev, longitude: parseFloat(e.target.value)}))}
                  style={{backgroundColor: newKeyPoint.longitude ? '#e8f5e8' : 'white'}}
                />
              </div>
              {newKeyPoint.latitude && newKeyPoint.longitude && (
                <p className="coordinates-set">✅ Coordinates set from map</p>
              )}
              <div className="keypoint-actions">
                <button type="button" onClick={addKeyPoint} className="btn-add">Add</button>
                <button type="button" onClick={() => setIsAddingKeyPoint(false)} className="btn-cancel">Cancel</button>
              </div>
            </div>
          )}
          
          {!isAddingKeyPoint && (
            <div className="keypoint-controls">
              <button type="button" onClick={() => setIsAddingKeyPoint(true)} className="btn-add-keypoint">
                + Add Key Point
              </button>
            </div>
          )}

          {/* Inline Map Section for picking coordinates */}
          {showMap && (
            <div className="map-section">
              <div className="map-container" style={{height: '350px', margin: '10px 0'}}>
                <MapContainer center={mapCenter} zoom={13} style={{ height: '100%', width: '100%' }}>
                  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                  {formData.keyPoints.map((kp, i) => (
                    <Marker key={i} position={[kp.latitude, kp.longitude]}>
                      <Popup>
                        <strong>{kp.name}</strong><br />
                        {kp.description}
                      </Popup>
                    </Marker>
                  ))}
                  {formData.keyPoints.length > 1 && (
                    <Polyline positions={formData.keyPoints.map(kp => [kp.latitude, kp.longitude])} color="blue" weight={3} />
                  )}
                  <MapClickHandler onAddKeyPoint={(lat, lng) => handleMapClick(lat, lng)} />
                </MapContainer>
              </div>
            </div>
          )}
        </div>

        {/* Transport Times Section - Auto-generated */}
        <div className="transport-times-section">
          <h4>Estimated Travel Times</h4>
          <p className="requirement-note">ℹ️ Travel times are automatically calculated based on tour distance</p>
          
          {(() => {
            const totalDistance = calculateTourDistance(formData.keyPoints);
            const autoTransportTimes = totalDistance > 0 ? generateTransportTimes(totalDistance) : [];
            
            return autoTransportTimes.map((transport, index) => (
              <div key={index} className="transport-item">
                <span className="transport-info">
                  <strong>{transport.type === 'walking' ? '🚶 Walking' : transport.type === 'bike' ? '🚴 Cycling' : '🚗 Driving'}</strong>
                  : {transport.minutes} minutes ({totalDistance.toFixed(1)} km)
                </span>
              </div>
            ));
          })()}
          
          {formData.keyPoints.length < 2 && (
            <p className="requirement-note">⚠️ Add at least 2 key points to calculate travel times</p>
          )}
        </div>

        {/* Map Section */}
        {/* This section is now rendered inline within the keypoints-section */}

        <div className="form-actions">
          <button type="submit" className="btn-save">💾 Save Changes</button>
          <button type="button" className="btn-cancel" onClick={onCancel}>Cancel</button>
        </div>
      </form>
    </div>
  );
};

const TourViewer: React.FC = () => {
  const [tours, setTours] = useState<Tour[]>([]);
  const [selectedTour, setSelectedTour] = useState<Tour | null>(null);
  const [userRole, setUserRole] = useState<string>('');
  const [userId, setUserId] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [reviewForm, setReviewForm] = useState({
    rating: 5,
    comment: '',
    visitDate: '',
    images: [] as File[]
  });
  const [simulatingPosition, setSimulatingPosition] = useState(false);
  const [userPositions, setUserPositions] = useState<UserPosition[]>([]);
  const [editingTour, setEditingTour] = useState<Tour | null>(null);
  const [statusChanges, setStatusChanges] = useState<{[key: string]: string}>({});
  const [hasPurchasedTour, setHasPurchasedTour] = useState<boolean>(false);
  const [checkingPurchase, setCheckingPurchase] = useState<boolean>(false);
  const [purchasing, setPurchasing] = useState<boolean>(false);
  const [startingTour, setStartingTour] = useState<boolean>(false);

  useEffect(() => {
    fetchTours();
    getUserInfo();
  }, []);

  const getUserInfo = () => {
    const role = localStorage.getItem('role') || '';
    const id = parseInt(localStorage.getItem('userId') || '0');
    console.log('🔍 DEBUG: User role from localStorage:', role);
    console.log('🔍 DEBUG: User ID from localStorage:', id);
    setUserRole(role);
    setUserId(id);
  };

  const fetchTours = async () => {
    try {
      const token = localStorage.getItem('token');
      const role = localStorage.getItem('role') || '';
      
      if (role === 'guide') {
        // For guides, use the dedicated endpoint to fetch all their tours
        const userId = localStorage.getItem('userId');
        console.log('📋 Fetching tours for guide with userId:', userId);
        
        try {
          // Try the dedicated /my/tours endpoint first
          const myToursResponse = await axios.get(`http://localhost:3005/api/tours/my/tours`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          console.log('✅ My tours response:', myToursResponse.data);
          setTours(myToursResponse.data.tours || []);
        } catch (myToursError) {
          console.warn('⚠️ /my/tours failed, trying with authorId filter:', myToursError);
          
          // Fallback to filtering by authorId with all statuses
          const [draftResponse, publishedResponse, archivedResponse] = await Promise.all([
            axios.get(`http://localhost:8080/api/tours?status=draft&authorId=${userId}`, {
              headers: { Authorization: `Bearer ${token}` }
            }).catch(() => ({ data: { tours: [] } })),
            axios.get(`http://localhost:8080/api/tours?status=published&authorId=${userId}`, {
              headers: { Authorization: `Bearer ${token}` }
            }).catch(() => ({ data: { tours: [] } })),
            axios.get(`http://localhost:8080/api/tours?status=archived&authorId=${userId}`, {
              headers: { Authorization: `Bearer ${token}` }
            }).catch(() => ({ data: { tours: [] } }))
          ]);
          
          // Combine all tour statuses for this guide
          const allTours = [
            ...(draftResponse.data.tours || []), 
            ...(publishedResponse.data.tours || []),
            ...(archivedResponse.data.tours || [])
          ];
          console.log('📊 Combined tours:', allTours.length);
          setTours(allTours);
        }
      } else {
        // For tourists, show only published tours from all authors
        const response = await axios.get('http://localhost:8080/api/tours', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setTours(response.data.tours || []);
      }
    } catch (error: any) {
      console.error('Error fetching tours:', error);
      setMessage('Error loading tours');
    } finally {
      setLoading(false);
    }
  };

  const handleTourSelect = (tour: Tour) => {
    // console.log("---------------------handleTourSelect()=>",tour)
    setSelectedTour(tour);
    setHasPurchasedTour(false); // Reset purchase status
    if (tour && userRole === 'tourist') {
      fetchUserPositions(tour._id);
      checkTourPurchase(tour._id);
    }
  };

  const checkTourPurchase = async (tourId: string) => {
    if (userRole !== 'tourist') return;
    
    setCheckingPurchase(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`http://localhost:8080/api/cart/purchased`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      const purchasedTourIds = response.data.tours?.map((tour: any) => tour._id) || [];
      setHasPurchasedTour(purchasedTourIds.includes(tourId));
    } catch (error) {
      console.error('Error checking purchase status:', error);
      setHasPurchasedTour(false);
    } finally {
      setCheckingPurchase(false);
    }
  };

  const fetchUserPositions = async (tourId: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`http://localhost:8080/api/position/my-position`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Convert single position to array format expected by the component
      if (response.data) {
        setUserPositions([{
          userId: response.data.touristId,
          tourId: tourId,
          latitude: response.data.latitude,
          longitude: response.data.longitude,
          timestamp: response.data.timestamp
        }]);
      } else {
        setUserPositions([]);
      }
    } catch (error: any) {
      if (error.response?.status === 404) {
        // 404 is expected when user hasn't started position simulator yet
        console.log('No position set yet - user needs to start tour simulator');
      } else {
        console.error('Error fetching positions:', error);
      }
      setUserPositions([]); // Set empty array on error
    }
  };

  const startPositionSimulator = async () => {
    if (!selectedTour) return;

    setSimulatingPosition(true);
    try {
      const token = localStorage.getItem('token');
      
      // Simulate movement through key points
      for (let i = 0; i < (selectedTour.keyPoints || []).length; i++) {
        const keyPoint = (selectedTour.keyPoints || [])[i];
        
        // Add some randomness to make it more realistic
        const randomLat = keyPoint.latitude + (Math.random() - 0.5) * 0.001;
        const randomLng = keyPoint.longitude + (Math.random() - 0.5) * 0.001;
        
        await axios.post('http://localhost:8080/api/position/update-position', {
          latitude: randomLat,
          longitude: randomLng
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });

        // Wait before next position
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      
      // Fetch updated positions
      fetchUserPositions(selectedTour._id);
      setMessage('Position simulation completed!');
    } catch (error: any) {
      console.error('Error simulating position:', error);
      setMessage('Error during position simulation');
    } finally {
      setSimulatingPosition(false);
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const publishTour = async (tourId: string) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(`http://localhost:8080/api/tours/${tourId}/publish`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setMessage('Tour published successfully!');
      fetchTours(); // Refresh tours list
      
      // Update selected tour if it's the one we just published
      if (selectedTour?._id === tourId) {
        const updatedTour = await axios.get(`http://localhost:8080/api/tours/${tourId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setSelectedTour(updatedTour.data);
      }
    } catch (error: any) {
      console.error('Error publishing tour:', error);
      setMessage(error.response?.data?.error || 'Error publishing tour');
    } finally {
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const archiveTour = async (tourId: string) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(`http://localhost:8080/api/tours/${tourId}/archive`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setMessage('Tour archived successfully!');
      fetchTours(); // Refresh tours list
      
      // Update selected tour if it's the one we just archived
      if (selectedTour?._id === tourId) {
        const updatedTour = await axios.get(`http://localhost:8080/api/tours/${tourId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setSelectedTour(updatedTour.data);
      }
    } catch (error: any) {
      console.error('Error archiving tour:', error);
      setMessage(error.response?.data?.error || 'Error archiving tour');
    } finally {
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const handleStatusChange = (tourId: string, newStatus: string) => {
    console.log('🔄 Status change:', { tourId, newStatus });
    setStatusChanges(prev => ({
      ...prev,
      [tourId]: newStatus
    }));
  };

  const applyStatusChanges = async () => {
    try {
      const token = localStorage.getItem('token');
      
      // Convert statusChanges to the format expected by batch-status endpoint
      const updates = Object.entries(statusChanges).map(([tourId, status]) => ({
        tourId,
        status
      }));
      
      console.log(`🔄 Applying batch status changes:`, updates);
      
      // Use the batch-status endpoint
      const response = await axios.put(`http://localhost:8080/api/tours/batch-status`, 
        { updates }, 
        {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      setMessage(response.data.message || `${updates.length} tour(s) status updated successfully!`);
      setStatusChanges({});
      fetchTours(); // Refresh tours list
      
      // Update selected tour if it was changed
      if (selectedTour && statusChanges[selectedTour._id]) {
        const updatedTour = await axios.get(`http://localhost:8080/api/tours/${selectedTour._id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setSelectedTour(updatedTour.data);
      }
    } catch (error: any) {
      console.error('Error applying status changes:', error);
      setMessage(error.response?.data?.error || 'Error applying status changes');
    } finally {
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const startEditTour = (tour: Tour) => {
    setEditingTour(tour);
  };

  const cancelEditTour = () => {
    setEditingTour(null);
  };

  const saveEditTour = async (updatedTour: any) => {
    try {
      const token = localStorage.getItem('token');
      
      // First update the tour basic info
      const tourUpdateData = {
        name: updatedTour.name,
        description: updatedTour.description,
        difficulty: updatedTour.difficulty,
        price: updatedTour.price,
        tags: updatedTour.tags,
        transportTimes: updatedTour.transportTimes
      };
      
      await axios.put(`http://localhost:8080/api/tours/${updatedTour.id}`, tourUpdateData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      // Handle keypoints - save new keypoints that were added and update edited ones
      if (updatedTour.keyPoints && updatedTour.keyPoints.length > 0) {
        console.log('🗝️ Syncing keypoints for tour:', updatedTour.id);
        
        // 1) Fetch current from backend
        const existingTour = await axios.get(`http://localhost:8080/api/tours/${updatedTour.id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const backendKeypoints = existingTour.data.keyPoints || [];

        // Build maps for quick lookup
        const backendByComposite = new Map(backendKeypoints.map((kp: any) => [
          `${kp.latitude}:${kp.longitude}:${kp.name}`, kp
        ]));

        // 2) Add new keypoints (those without _id)
        const newKeypoints = updatedTour.keyPoints.filter((kp: any) => !kp._id);
        for (const keypoint of newKeypoints) {
          try {
            const formData = new FormData();
            formData.append('name', keypoint.name);
            formData.append('description', keypoint.description);
            formData.append('latitude', keypoint.latitude.toString());
            formData.append('longitude', keypoint.longitude.toString());
            formData.append('order', (keypoint.order ?? backendKeypoints.length).toString());
            
            await axios.post(`http://localhost:8080/api/tours/${updatedTour.id}/keypoints`, formData, {
              headers: { 
                Authorization: `Bearer ${token}`,
                'Content-Type': 'multipart/form-data'
              }
            });
            console.log('✅ Keypoint added:', keypoint.name);
          } catch (err: any) {
            console.error('❌ Error adding keypoint:', err.response?.data || err.message);
          }
        }

        // 3) Update edited keypoints (simple heuristic: those with _id and changed coords/name/description)
        const maybeEdited = updatedTour.keyPoints.filter((kp: any) => kp._id);
        for (const kp of maybeEdited) {
          const match = backendByComposite.get(`${kp.latitude}:${kp.longitude}:${kp.name}`);
          if (!match) {
            // Something differs; try PUT to update by id path
            try {
              const updatePayload = {
                name: kp.name,
                description: kp.description,
                latitude: kp.latitude,
                longitude: kp.longitude,
                order: kp.order
              };
              await axios.put(`http://localhost:3005/api/tours/${updatedTour.id}/keypoints/${kp._id}`, updatePayload, {
                headers: { Authorization: `Bearer ${token}` }
              });
              console.log('✏️ Keypoint updated:', kp._id);
            } catch (err: any) {
              console.warn('⚠️ Update keypoint via PUT failed, falling back (if endpoint missing).', err.response?.data || err.message);
            }
          }
        }
      }
      
      setMessage('Tour updated successfully!');
      setEditingTour(null);
      fetchTours(); // Refresh tours list
      
      // Update selected tour if it's the one being edited
      if (selectedTour?._id === updatedTour.id) {
        const refreshedTour = await axios.get(`http://localhost:8080/api/tours/${updatedTour.id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setSelectedTour(refreshedTour.data);
      }
    } catch (error: any) {
      console.error('Error updating tour:', error);
      setMessage(error.response?.data?.error || 'Error updating tour');
    } finally {
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const addToCart = async () => {
    if (!selectedTour || userRole !== 'tourist') return;

    setPurchasing(true);
    try {
      const token = localStorage.getItem('token');
      
      await axios.post(`http://localhost:8080/api/cart/add`, {
        tourId: selectedTour._id
      }, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      setMessage('Tour added to cart successfully!');
      
    } catch (error: any) {
      console.error('Error adding to cart:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Error adding tour to cart';
      setMessage(errorMessage);
    } finally {
      setPurchasing(false);
      setTimeout(() => setMessage(''), 5000);
    }
  };

  const startTour = async () => {
    if (!selectedTour || userRole !== 'tourist') return;

    setStartingTour(true);
    try {
      const token = localStorage.getItem('token');
      
      // First get current position
      let position;
      try {
        const positionResponse = await axios.get('http://localhost:8080/api/position/my-position', {
          headers: { Authorization: `Bearer ${token}` }
        });
        position = positionResponse.data;
      } catch (posError: any) {
        if (posError.response?.status === 404) {
          setMessage('Please set your position in the Position Simulator first');
          return;
        }
        throw posError;
      }

      // Start tour execution
      await axios.post('http://localhost:8080/api/execution/start', {
        tourId: selectedTour._id,
        latitude: position.latitude,
        longitude: position.longitude
      }, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      setMessage('🎯 Tour started successfully! Check Tour Execution page to track your progress.');
      
    } catch (error: any) {
      console.error('Error starting tour:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Error starting tour';
      setMessage(errorMessage);
    } finally {
      setStartingTour(false);
      setTimeout(() => setMessage(''), 8000);
    }
  };

  const submitReview = async () => {
    if (!selectedTour || userRole !== 'tourist') return;

    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      
      formData.append('rating', reviewForm.rating.toString());
      formData.append('comment', reviewForm.comment);
      formData.append('visitDate', reviewForm.visitDate);
      
      reviewForm.images.forEach((file, index) => {
        formData.append(`images`, file);
      });

      await axios.post(`http://localhost:8080/api/tours/${selectedTour._id}/reviews`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      setMessage('Review submitted successfully!');
      setReviewForm({ rating: 5, comment: '', visitDate: '', images: [] });
      
      // Refresh tour data
      const updatedTour = await axios.get(`http://localhost:8080/api/tours/${selectedTour._id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      // console.log("----------------------updatedTour=>",updatedTour)
      setSelectedTour(updatedTour.data);
      
      // Update tours list
      setTours(prev => prev.map(t => t._id === selectedTour._id ? updatedTour.data : t));
      
    } catch (error: any) {
      console.error('Error submitting review:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Error submitting review';
      console.error('Full error details:', error.response?.data || error);
      setMessage(errorMessage);
    } finally {
      setTimeout(() => setMessage(''), 5000);
    }
  };

  const renderStars = (rating: number) => {
    return '★'.repeat(rating) + '☆'.repeat(5 - rating);
  };
  
  // const extractFilePath = (url: string) => {
  //   try {
  //     console.log("url=",url)
  //     const parsedUrl = new URL(url);
  //     console.log("parsedUrl=",parsedUrl)
  //     console.log("ret value=",parsedUrl.pathname.startsWith('/') ? parsedUrl.pathname.slice(1) : parsedUrl.pathname)
  //     // Remove the leading slash from pathname if it exists
  //     return parsedUrl.pathname.startsWith('/')
  //       ? parsedUrl.pathname.slice(1)
  //       : parsedUrl.pathname;
  //   } catch {
  //     throw new Error(`Invalid URL format for ${url}`);
  //   }
  // }

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case 'easy': return '#4CAF50';
      case 'medium': return '#FF9800';
      case 'hard': return '#f44336';
      default: return '#757575';
    }
  };

  if (loading) {
    return <div className="loading">Loading tours...</div>;
  }

  return (
    <div className="tour-viewer">
      <h2>Tours</h2>
      
      {message && <div className={`message ${message.includes('Error') ? 'error' : 'success'}`}>{message}</div>}
      
      <div className="tour-viewer-layout">
        <div className="tours-sidebar">
          <div className="sidebar-header">
            <h3>
{console.log('🔍 DEBUG: userRole check for header:', userRole, userRole === 'guide')}
              {userRole === 'guide' ? `My Tours (${tours.length})` : `Available Tours (${tours.length})`}
            </h3>
            {userRole === 'guide' && Object.keys(statusChanges).length > 0 && (
              <button 
                className="btn-apply"
                onClick={applyStatusChanges}
                title="Apply status changes"
              >
                Apply Changes ({Object.keys(statusChanges).length})
              </button>
            )}
          </div>
          <div className="tours-list">
            {console.log('🔍 DEBUG: Tours array:', tours.length, tours.map(t => ({id: t._id, name: t.name, authorId: t.authorId, status: t.status, fullTour: t})))}
            {tours.map(tour => (
              <div 
                key={tour._id} 
                className={`tour-card ${selectedTour?._id === tour._id ? 'selected' : ''} ${tour.status}`}
                onClick={() => handleTourSelect(tour)}
              >
                <div className="tour-header">
                  <h4>{tour.name}</h4>
                  <div className="tour-header-right">
                    <span className="price">€{tour.price}</span>
                    <span className={`status-badge ${tour.status}`}>
                      {tour.status === 'draft' ? 'Draft' : 
                       tour.status === 'published' ? 'Published' : 
                       tour.status === 'archived' ? 'Archived' : tour.status}
                    </span>
                  </div>
                </div>
                <p className="tour-description">{tour.description}</p>
                <div className="tour-meta">
                  <span 
                    className="difficulty" 
                    style={{ backgroundColor: getDifficultyColor(tour.difficulty) }}
                  >
                    {tour.difficulty}
                  </span>
                  <span className="rating">
                    {renderStars(Math.round(tour.averageRating || 0))} 
                    ({(tour.reviews || []).length} reviews)
                  </span>
                </div>
                <div className="tour-tags">
                  {(tour.tags || []).map(tag => (
                    <span key={tag} className="tag">{tag}</span>
                  ))}
                </div>
                <div className="tour-info">
                  <small>
                    By {tour.authorName} • {(tour.keyPoints || []).length} key points
                    {tour.keyPoints && tour.keyPoints.length > 1 && (
                      <> • {tour.distanceKm || calculateTourDistance(tour.keyPoints)} km total</>
                    )}
                  </small>
                </div>
                
                {/* Status management and edit for guides */}
                {console.log('🔍 DEBUG: Tour management check:', userRole === 'guide', tour.authorId === userId, tour.authorId, userId)}
                {userRole === 'guide' && tour.authorId === userId && (
                  <div className="tour-management" onClick={(e) => e.stopPropagation()}>
                    <div className="status-controls">
                      <label htmlFor={`status-${tour._id}`}>Status:</label>
                      <select 
                        id={`status-${tour._id}`}
                        value={statusChanges[tour._id] || tour.status}
                        onChange={(e) => handleStatusChange(tour._id, e.target.value)}
                        className="status-dropdown"
                      >
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                      </select>
                    </div>
                    <div className="action-buttons">
                      <button 
                        className="btn-edit"
                        onClick={() => startEditTour(tour)}
                        title="Edit this tour"
                      >
                        ✏️ Edit
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="tour-details">
          {editingTour ? (
            <TourEditForm 
              tour={editingTour}
              onSave={saveEditTour}
              onCancel={cancelEditTour}
            />
          ) : selectedTour ? (
            <div className="tour-detail-content">
              <div className="tour-detail-header">
                <div className="tour-title-section">
                  <h3>{selectedTour.name}</h3>
                  <span className={`status-badge ${selectedTour.status}`}>
                    {selectedTour.status === 'draft' ? 'Draft' : 
                     selectedTour.status === 'published' ? 'Published' : 
                     selectedTour.status === 'archived' ? 'Archived' : selectedTour.status}
                  </span>
                </div>
                <div className="tour-actions">
                  {/* Guide actions */}
                  {userRole === 'guide' && selectedTour.authorId === userId && (
                    <>
                      {selectedTour.status === 'draft' && (
                        <button 
                          className="btn-publish"
                          onClick={() => publishTour(selectedTour._id)}
                          title="Publish this tour"
                        >
                          📤 Publish Tour
                        </button>
                      )}
                      {selectedTour.status === 'published' && (
                        <button 
                          className="btn-archive"
                          onClick={() => archiveTour(selectedTour._id)}
                          title="Archive this tour"
                        >
                          📦 Archive Tour
                        </button>
                      )}
                    </>
                  )}
                  
                  {/* Tourist actions */}
                  {userRole === 'tourist' && (
                    <>
                      {selectedTour.status === 'published' && !hasPurchasedTour && !checkingPurchase && (
                        <button 
                          onClick={addToCart}
                          disabled={purchasing}
                          className="btn-purchase"
                        >
                          {purchasing ? 'Adding...' : `🛒 Add to Cart (€${selectedTour.price})`}
                        </button>
                      )}
                      {selectedTour.status === 'archived' && (
                        <span className="archived-badge">📦 Archived - Cannot add to cart</span>
                      )}
                      {hasPurchasedTour && (
                        <span className="purchased-badge">✅ Purchased</span>
                      )}
                      {hasPurchasedTour && (selectedTour.status === 'published' || selectedTour.status === 'archived') && (
                        <button 
                          onClick={startTour}
                          disabled={startingTour}
                          className="btn-start-tour"
                        >
                          {startingTour ? 'Starting...' : '🎯 Start Tour'}
                        </button>
                      )}
                      <button 
                        onClick={startPositionSimulator}
                        disabled={simulatingPosition}
                        className="simulator-btn"
                      >
                        {simulatingPosition ? 'Simulating...' : '📍 Position Simulator'}
                      </button>
                    </>
                  )}
                </div>
              </div>
              
              <div className="tour-map">
                <MapContainer
                  center={(selectedTour.keyPoints || []).length > 0 ? 
                    [selectedTour.keyPoints[0].latitude, selectedTour.keyPoints[0].longitude] : 
                    [44.7866, 20.4489]
                  }
                  zoom={13}
                  style={{ height: '400px', width: '100%' }}
                >
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  
                  {/* Key Points - Only show to purchased tourists and guides/admins */}
                  {(userRole !== 'tourist' || hasPurchasedTour) && (selectedTour.keyPoints || []).map((keyPoint, index) => (
                    <Marker
                      key={keyPoint._id}
                      position={[keyPoint.latitude, keyPoint.longitude]}
                    >
                      <Popup>
                        <div className="popup-content">
                          <strong>{keyPoint.name}</strong>
                          <p>{keyPoint.description}</p>
                          {(keyPoint.images || []).length > 0 && (
                            <div className="popup-images">
                              {(keyPoint.images || []).map((image, imgIndex) => (
                                <img 
                                  key={imgIndex}
                                  src={`http://localhost:8080${image}`} 
                                  alt={keyPoint.name}
                                  style={{ width: '100px', height: '60px', objectFit: 'cover', margin: '2px' }}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      </Popup>
                    </Marker>
                  ))}
                  
                  {/* Show only start point for non-purchased tourists */}
                  {userRole === 'tourist' && !hasPurchasedTour && selectedTour.keyPoints && selectedTour.keyPoints.length > 0 && (
                    <Marker
                      position={[selectedTour.keyPoints[0].latitude, selectedTour.keyPoints[0].longitude]}
                    >
                      <Popup>
                        <div className="popup-content">
                          <strong>🏁 Starting Point</strong>
                          <p>Purchase this tour to see all key points!</p>
                        </div>
                      </Popup>
                    </Marker>
                  )}
                  
                  {/* Tour Route - Only show to purchased tourists and guides/admins */}
                  {(userRole !== 'tourist' || hasPurchasedTour) && (selectedTour.keyPoints || []).length > 1 && (
                    <Polyline
                      positions={(selectedTour.keyPoints || []).map(kp => [kp.latitude, kp.longitude])}
                      color="#2196F3"
                      weight={4}
                      opacity={0.7}
                    />
                  )}
                  
                  {/* User Positions */}
                  {userPositions.map((position, index) => (
                    <Marker
                      key={index}
                      position={[position.latitude, position.longitude]}
                      icon={L.divIcon({
                        className: 'user-position-marker',
                        html: '<div style="background: #FF5722; border-radius: 50%; width: 12px; height: 12px; border: 2px solid white;"></div>',
                        iconSize: [16, 16],
                        iconAnchor: [8, 8]
                      })}
                    >
                      <Popup>
                        <div>
                          <strong>Your Position</strong>
                          <p>{new Date(position.timestamp).toLocaleString()}</p>
                        </div>
                      </Popup>
                    </Marker>
                  ))}
                </MapContainer>
              </div>

              <div className="tour-info-section">
                <div className="tour-stats">
                  <div className="stat">
                    <span className="stat-value">
                      {userRole !== 'tourist' || hasPurchasedTour 
                        ? (selectedTour.keyPoints || []).length
                        : '?' 
                      }
                    </span>
                    <span className="stat-label">
                      {userRole !== 'tourist' || hasPurchasedTour ? 'Key Points' : 'Key Points (Hidden)'}
                    </span>
                  </div>
                  <div className="stat">
                    <span className="stat-value">
                      {selectedTour.averageRating && !isNaN(selectedTour.averageRating) 
                        ? Math.round(selectedTour.averageRating * 10) / 10
                        : '0.0'
                      }
                    </span>
                    <span className="stat-label">Rating</span>
                  </div>
                  <div className="stat">
                    <span className="stat-value">{(selectedTour.reviews || []).length}</span>
                    <span className="stat-label">Reviews</span>
                  </div>
                  <div className="stat">
                    <span className="stat-value">
                      {selectedTour.distanceKm !== undefined 
                        ? `${selectedTour.distanceKm} km`
                        : `${calculateTourDistance(selectedTour.keyPoints || [])} km`
                      }
                    </span>
                    <span className="stat-label">Total Distance</span>
                  </div>
                </div>

                {/* Transport times breakdown */}
                {selectedTour.keyPoints && selectedTour.keyPoints.length > 1 && (
                  <div className="transport-times-breakdown">
                    <h4>Estimated Travel Times</h4>
                    <div className="transport-times-list">
                      {(() => {
                        const totalDistance = selectedTour.distanceKm || calculateTourDistance(selectedTour.keyPoints);
                        const transportTimes = selectedTour.transportTimes && selectedTour.transportTimes.length > 0 
                          ? selectedTour.transportTimes 
                          : generateTransportTimes(totalDistance);
                        
                        return transportTimes.map((transport, index) => (
                          <div key={index} className="transport-time-item">
                            <span className="transport-icon">
                              {transport.type === 'walking' ? '🚶' : 
                               transport.type === 'bike' ? '🚴' : '🚗'}
                            </span>
                            <span className="transport-type">
                              {transport.type === 'walking' ? 'Walking' : 
                               transport.type === 'bike' ? 'Cycling' : 'Driving'}
                            </span>
                            <span className="transport-time">{transport.minutes} min</span>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                )}

                {/* Distance breakdown between keypoints - Only for purchased tours */}
                {(userRole !== 'tourist' || hasPurchasedTour) && selectedTour.keyPoints && selectedTour.keyPoints.length > 1 && (
                  <div className="distance-breakdown">
                    <h4>Distance Between Key Points</h4>
                    <div className="distance-list">
                      {calculateKeyPointDistances(selectedTour.keyPoints).map((distance, index) => (
                        <div key={index} className="distance-item">
                          <span className="distance-points">
                            {selectedTour.keyPoints[index].name} → {selectedTour.keyPoints[index + 1].name}
                          </span>
                          <span className="distance-value">{distance} km</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Message for non-purchased tourists */}
                {userRole === 'tourist' && !hasPurchasedTour && (
                  <div className="purchase-required-message">
                    <h4>🔒 Detailed Tour Information</h4>
                    <p>Purchase this tour to see:</p>
                    <ul>
                      <li>All key points and their locations</li>
                      <li>Detailed route map</li>
                      <li>Distance breakdown between points</li>
                      <li>Complete tour navigation</li>
                    </ul>
                  </div>
                )}
              </div>

              {/* Review Form for Tourists */}
              {userRole === 'tourist' && (
                <div className="review-form">
                  <h4>Leave a Review</h4>
                  {checkingPurchase ? (
                    <p>Checking purchase status...</p>
                  ) : !hasPurchasedTour ? (
                    <div className="purchase-required-message">
                      <p className="error-message">
                        ⚠️ You must purchase this tour before leaving a review.
                      </p>
                    </div>
                  ) : (
                    <>
                  <div className="form-group">
                    <label>Rating</label>
                    <div className="star-rating">
                      {[1,2,3,4,5].map(star => (
                        <span
                          key={star}
                          className={`star ${star <= reviewForm.rating ? 'active' : ''}`}
                          onClick={() => setReviewForm(prev => ({...prev, rating: star}))}
                        >
                          ★
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Comment</label>
                    <textarea
                      value={reviewForm.comment}
                      onChange={(e) => setReviewForm(prev => ({...prev, comment: e.target.value}))}
                      placeholder="Share your experience..."
                      rows={4}
                    />
                  </div>
                  <div className="form-group">
                    <label>Visit Date</label>
                    <input
                      type="date"
                      value={reviewForm.visitDate}
                      onChange={(e) => setReviewForm(prev => ({...prev, visitDate: e.target.value}))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Images</label>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={(e) => setReviewForm(prev => ({
                        ...prev, 
                        images: e.target.files ? Array.from(e.target.files) : []
                      }))}
                    />
                  </div>
                  <button onClick={submitReview} className="submit-review-btn">
                    Submit Review
                  </button>
                    </>
                  )}
                </div>
              )}

              {/* Reviews List */}
              <div className="reviews-section">
                <h4>Reviews ({(selectedTour.reviews || []).length})</h4>
                <div className="reviews-list">
                  {(selectedTour.reviews || []).map(review => (
                    <div key={review._id} className="review-item">
                      <div className="review-header">
                        <span className="reviewer-name">{review.userName || review.tourist_name} </span>
                        <span className="review-rating">{renderStars(review.rating)}</span>
                        <span className="review-date">
                          {new Date(review.createdAt || review.created_at).toLocaleDateString()}
                          {review.createdAt}
                        </span>
                      </div>
                      <p className="review-comment">{review.comment}</p>
                      {(review.images || []).length > 0 && (
                        <div className="review-images">
                          {(review.images || []).map((image, index) => (
                            <img
                              key={index}
                              // src={`http://localhost:8080${image}`}
                              src={`http://localhost:3005${image}`}
                              alt="Review"
                              className="review-image"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="no-selection">
              <h3>Select a tour to view details</h3>
              <p>Choose a tour from the list to see its map, key points, and reviews.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TourViewer;