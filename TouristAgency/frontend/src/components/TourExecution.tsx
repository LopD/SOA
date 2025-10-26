import React, { useState, useEffect, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import axios from 'axios';
import './TourViewer.css';

// Fix default markers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

interface Tour {
  _id: string;
  name: string;
  description: string;
  keyPoints: KeyPoint[];
  averageRating: number;
  status: string;
}

interface KeyPoint {
  _id: string;
  name: string;
  description: string;
  latitude: number;
  longitude: number;
  order: number;
}

interface CompletedKeyPoint {
  keyPointId: string;
  completedAt: string;
  latitude: number;
  longitude: number;
}

interface TourExecutionSession {
  _id: string;
  touristId: number;
  tourId: string;
  status: 'active' | 'completed' | 'abandoned';
  startedAt: string;
  completedAt?: string;
  abandonedAt?: string;
  lastActivity: string;
  completedKeyPoints: CompletedKeyPoint[];
  currentPosition: {
    latitude: number;
    longitude: number;
    timestamp: string;
  };
}

interface TourExecutionProps {
  token: string;
}

const TourExecution: React.FC<TourExecutionProps> = ({ token }) => {
  const [activeSession, setActiveSession] = useState<TourExecutionSession | null>(null);
  const [currentTour, setCurrentTour] = useState<Tour | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [message, setMessage] = useState<string>('');
  const [currentPosition, setCurrentPosition] = useState<{lat: number, lng: number} | null>(null);
  const [proximityChecking, setProximityChecking] = useState<boolean>(false);

  // Load active sessions on mount
  useEffect(() => {
    loadActiveSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Set up periodic position checking
  const checkPositionPeriodically = useCallback(() => {
    if (!activeSession || activeSession.status !== 'active') return;

    const intervalId = setInterval(async () => {
      try {
        // First get current position
        const positionResponse = await axios.get('http://localhost:8080/api/position/my-position', {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (positionResponse.data) {
          const { latitude, longitude } = positionResponse.data;
          setCurrentPosition({ lat: latitude, lng: longitude });

          // Then check proximity to key points
          setProximityChecking(true);
          const checkResponse = await axios.post(
            `http://localhost:8080/api/execution/${activeSession._id}/check-position`,
            { latitude, longitude },
            { headers: { Authorization: `Bearer ${token}` } }
          );

          if (checkResponse.data.newKeyPointCompleted) {
            setMessage(`🎉 Key point completed! (${checkResponse.data.completedCount}/${checkResponse.data.totalKeyPoints})`);
            setTimeout(() => setMessage(''), 5000);
            
            // Update session data
            setActiveSession(checkResponse.data.session);
          }
        }
      } catch (error: any) {
        console.error('Periodic position check error:', error);
        if (error.response?.status === 404) {
          setMessage('Position not set. Please use Position Simulator to set your location.');
        }
      } finally {
        setProximityChecking(false);
      }
    }, 2000); // Check every 2 seconds (testing mode - faster checks)

    return intervalId;
  }, [activeSession, token]);

  useEffect(() => {
    if (activeSession && activeSession.status === 'active') {
      const intervalId = checkPositionPeriodically();
      return () => {
        if (intervalId) clearInterval(intervalId);
      };
    }
  }, [activeSession, checkPositionPeriodically]);

  const loadActiveSession = async () => {
    try {
      setLoading(true);
      const response = await axios.get('http://localhost:8080/api/execution/active', {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.sessions && response.data.sessions.length > 0) {
        const session = response.data.sessions[0]; // Get most recent active session
        setActiveSession(session);
        await loadTourDetails(session.tourId);
      } else {
        setMessage('No active tour sessions');
      }
    } catch (error: any) {
      console.error('Load active session error:', error);
      setMessage('Error loading active sessions');
    } finally {
      setLoading(false);
    }
  };

  const loadTourDetails = async (tourId: string) => {
    try {
      const response = await axios.get(`http://localhost:8080/api/tours/${tourId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCurrentTour(response.data);
    } catch (error: any) {
      console.error('Load tour details error:', error);
      setMessage('Error loading tour details');
    }
  };

  const completeTour = async () => {
    if (!activeSession) return;

    try {
      await axios.put(
        `http://localhost:8080/api/execution/${activeSession._id}/complete`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setMessage('🎉 Tour completed successfully!');
      setActiveSession(prev => prev ? { ...prev, status: 'completed', completedAt: new Date().toISOString() } : null);
    } catch (error: any) {
      console.error('Complete tour error:', error);
      setMessage(error.response?.data?.error || 'Error completing tour');
    }
  };

  const abandonTour = async () => {
    if (!activeSession) return;

    if (window.confirm('Are you sure you want to abandon this tour?')) {
      try {
        await axios.put(
          `http://localhost:8080/api/execution/${activeSession._id}/abandon`,
          {},
          { headers: { Authorization: `Bearer ${token}` } }
        );

        setMessage('Tour abandoned');
        setActiveSession(prev => prev ? { ...prev, status: 'abandoned', abandonedAt: new Date().toISOString() } : null);
      } catch (error: any) {
        console.error('Abandon tour error:', error);
        setMessage(error.response?.data?.error || 'Error abandoning tour');
      }
    }
  };

  const manualCompleteKeyPoint = async (keyPointId: string) => {
    if (!activeSession) return;

    try {
      const response = await axios.post(
        `http://localhost:8080/api/execution/${activeSession._id}/complete-keypoint/${keyPointId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setMessage(`🎉 Key point manually completed! (${response.data.completedCount}/${response.data.totalKeyPoints})`);
      setActiveSession(response.data.session);
      setTimeout(() => setMessage(''), 5000);
    } catch (error: any) {
      console.error('Manual complete key point error:', error);
      setMessage(error.response?.data?.error || 'Error completing key point');
      setTimeout(() => setMessage(''), 5000);
    }
  };

  const getKeyPointStatus = (keyPoint: KeyPoint) => {
    if (!activeSession) return 'not-started';
    return activeSession.completedKeyPoints.some(cp => cp.keyPointId === keyPoint._id) 
      ? 'completed' 
      : 'pending';
  };

  if (loading) {
    return <div className="tour-execution-loading">Loading active tour session...</div>;
  }

  if (!activeSession || activeSession.status !== 'active') {
    return (
      <div className="tour-execution-empty">
        <h2>🎯 Tour Execution</h2>
        <p>No active tour sessions. Start a tour from the Tours page to begin execution.</p>
        {message && <div className="message">{message}</div>}
      </div>
    );
  }

  return (
    <div className="tour-execution">
      <div className="execution-header">
        <h2>🎯 Active Tour: {currentTour?.name}</h2>
        <div className="execution-status">
          <span className="status-active">Active</span>
          <span className="execution-time">
            Started: {new Date(activeSession.startedAt).toLocaleString()}
          </span>
        </div>
      </div>

      {message && (
        <div className={`message ${message.includes('Error') ? 'error' : 'success'}`}>
          {message}
          {proximityChecking && <span className="checking-indicator"> 📡 Checking proximity...</span>}
        </div>
      )}

      <div className="execution-content">
        <div className="execution-map">
          <MapContainer
            center={activeSession.currentPosition ? 
              [activeSession.currentPosition.latitude, activeSession.currentPosition.longitude] :
              [44.7866, 20.4489]
            }
            zoom={15}
            style={{ height: '400px', width: '100%' }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            
            {/* Current position */}
            {currentPosition && (
              <Marker position={[currentPosition.lat, currentPosition.lng]}>
                <Popup>
                  <strong>📍 Your Current Position</strong>
                  <br />
                  Updated: {new Date().toLocaleTimeString()}
                </Popup>
              </Marker>
            )}

            {/* Tour key points */}
            {currentTour?.keyPoints.map((keyPoint, index) => {
              const status = getKeyPointStatus(keyPoint);
              const iconUrl = status === 'completed' 
                ? 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png'
                : index === 0
                ? 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png'
                : 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png';

              return (
                <Marker
                  key={keyPoint._id}
                  position={[keyPoint.latitude, keyPoint.longitude]}
                  icon={new L.Icon({
                    iconUrl,
                    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
                    iconSize: [25, 41],
                    iconAnchor: [12, 41],
                    popupAnchor: [1, -34],
                    shadowSize: [41, 41]
                  })}
                >
                  <Popup>
                    <div className="keypoint-popup">
                      <strong>{keyPoint.name}</strong>
                      <p>{keyPoint.description}</p>
                      <div className={`keypoint-status ${status}`}>
                        {status === 'completed' ? '✅ Completed' : '⏳ Pending'}
                      </div>
                      {status === 'completed' && (
                        <small>
                          Completed: {new Date(
                            activeSession.completedKeyPoints
                              .find(cp => cp.keyPointId === keyPoint._id)?.completedAt || ''
                          ).toLocaleString()}
                        </small>
                      )}
                    </div>
                  </Popup>
                </Marker>
              );
            })}

            {/* Tour route */}
            {currentTour?.keyPoints && currentTour.keyPoints.length > 1 && (
              <Polyline
                positions={currentTour.keyPoints.map(kp => [kp.latitude, kp.longitude])}
                color="#2196F3"
                weight={3}
                opacity={0.7}
              />
            )}
          </MapContainer>
        </div>

        <div className="execution-sidebar">
          <div className="progress-section">
            <h3>📊 Progress</h3>
            <div className="progress-stats">
              <div className="progress-item">
                <span className="progress-label">Key Points Completed:</span>
                <span className="progress-value">
                  {activeSession.completedKeyPoints.length} / {currentTour?.keyPoints.length || 0}
                </span>
              </div>
              <div className="progress-item">
                <span className="progress-label">Last Activity:</span>
                <span className="progress-value">
                  {new Date(activeSession.lastActivity).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          <div className="keypoints-list">
            <h3>🗺️ Key Points</h3>
            {currentTour?.keyPoints.map((keyPoint, index) => {
              const status = getKeyPointStatus(keyPoint);
              return (
                <div key={keyPoint._id} className={`keypoint-item ${status}`}>
                  <div className="keypoint-number">{index + 1}</div>
                  <div className="keypoint-info">
                    <strong>{keyPoint.name}</strong>
                    <div className="keypoint-status-badge">
                      {status === 'completed' ? '✅ Done' : '⏳ Pending'}
                    </div>
                    <p className="keypoint-description">{keyPoint.description}</p>
                  </div>
                  <div className="keypoint-actions">
                    {status === 'pending' && (
                      <button
                        className="btn-check-point"
                        onClick={() => manualCompleteKeyPoint(keyPoint._id)}
                        title="Manually mark as visited"
                      >
                        ✓ Check
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="execution-actions">
            <button
              onClick={completeTour}
              className="btn-complete"
              disabled={activeSession.completedKeyPoints.length !== (currentTour?.keyPoints.length || 0)}
            >
              ✅ Complete Tour
            </button>
            <button
              onClick={abandonTour}
              className="btn-abandon"
            >
              ❌ Abandon Tour
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TourExecution;