import React, { useState, useEffect, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import axios from 'axios';
import './TourExecution.css';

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

  useEffect(() => {
    loadActiveSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkPositionPeriodically = useCallback(() => {
    if (!activeSession || activeSession.status !== 'active') return;

    const intervalId = setInterval(async () => {
      try {
        const positionResponse = await axios.get('http://localhost:8080/api/position/my-position', {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (positionResponse.data) {
          const { latitude, longitude } = positionResponse.data;
          setCurrentPosition({ lat: latitude, lng: longitude });

          setProximityChecking(true);
          const checkResponse = await axios.post(
            `http://localhost:8080/api/execution/${activeSession._id}/check-position`,
            { latitude, longitude },
            { headers: { Authorization: `Bearer ${token}` } }
          );

          if (checkResponse.data.newKeyPointCompleted) {
            setMessage(`🎉 Key point completed! (${checkResponse.data.completedCount}/${checkResponse.data.totalKeyPoints})`);
            setTimeout(() => setMessage(''), 5000);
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
    }, 2000);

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
        const session = response.data.sessions[0];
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

  const getProgressPercentage = () => {
    if (!activeSession || !currentTour) return 0;
    return Math.round((activeSession.completedKeyPoints.length / currentTour.keyPoints.length) * 100);
  };

  if (loading) {
    return (
      <div className="execution-container">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Loading active tour session...</p>
        </div>
      </div>
    );
  }

  if (!activeSession || activeSession.status !== 'active') {
    return (
      <div className="execution-container">
        <div className="empty-execution">
          <div className="empty-icon">🎯</div>
          <h2 className="empty-title">No Active Tour</h2>
          <p className="empty-text">Start a tour from the Tours page to begin your adventure!</p>
          {message && (
            <div className="notification notification-info">
              <span className="notification-icon">ℹ️</span>
              <span className="notification-text">{message}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="execution-container">
      <div className="execution-hero">
        <div className="hero-content">
          <h1 className="hero-title">
            <span className="hero-icon">🎯</span>
            {currentTour?.name}
          </h1>
          <div className="hero-meta">
            <span className="status-badge active">🟢 Active</span>
            <span className="start-time">
              Started: {new Date(activeSession.startedAt).toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </span>
          </div>
        </div>

        <div className="progress-ring-container">
          <svg className="progress-ring" width="120" height="120">
            <circle
              className="progress-ring-circle-bg"
              stroke="#374151"
              strokeWidth="8"
              fill="transparent"
              r="52"
              cx="60"
              cy="60"
            />
            <circle
              className="progress-ring-circle"
              stroke="url(#gradient)"
              strokeWidth="8"
              fill="transparent"
              r="52"
              cx="60"
              cy="60"
              strokeDasharray={`${2 * Math.PI * 52}`}
              strokeDashoffset={`${2 * Math.PI * 52 * (1 - getProgressPercentage() / 100)}`}
            />
            <defs>
              <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#10b981" />
                <stop offset="100%" stopColor="#059669" />
              </linearGradient>
            </defs>
          </svg>
          <div className="progress-text">
            <span className="progress-percentage">{getProgressPercentage()}%</span>
            <span className="progress-label">Complete</span>
          </div>
        </div>
      </div>

      {message && (
        <div className={`notification ${message.includes('Error') ? 'notification-error' : 'notification-success'}`}>
          <span className="notification-icon">{message.includes('Error') ? '⚠️' : '✓'}</span>
          <span className="notification-text">{message}</span>
          {proximityChecking && <span className="checking-pulse">📡 Checking...</span>}
        </div>
      )}

      <div className="execution-grid">
        <div className="map-section">
          <div className="map-card">
            <div className="map-header">
              <h3 className="map-title">
                <span className="map-icon">🗺️</span>
                Live Map
              </h3>
              {proximityChecking && (
                <span className="proximity-indicator">
                  <span className="pulse-dot"></span>
                  Tracking
                </span>
              )}
            </div>
            <div className="map-wrapper-exec">
              <MapContainer
                center={activeSession.currentPosition ? 
                  [activeSession.currentPosition.latitude, activeSession.currentPosition.longitude] :
                  [44.7866, 20.4489]
                }
                zoom={15}
                scrollWheelZoom={true}
                style={{ height: '100%', width: '100%', minHeight: '500px' }}
              >
                <TileLayer
                  attribution='&copy; OpenStreetMap'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                
                {currentPosition && (
                  <Marker position={[currentPosition.lat, currentPosition.lng]}>
                    <Popup>
                      <div className="map-popup">
                        <strong>📍 Your Position</strong>
                        <p>Updated: {new Date().toLocaleTimeString()}</p>
                      </div>
                    </Popup>
                  </Marker>
                )}

                {currentTour?.keyPoints.map((keyPoint, index) => {
                  const status = getKeyPointStatus(keyPoint);
                  const iconUrl = status === 'completed' 
                    ? 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png'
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
                        <div className="map-popup">
                          <strong>{index + 1}. {keyPoint.name}</strong>
                          <p>{keyPoint.description}</p>
                          <div className={`popup-status ${status}`}>
                            {status === 'completed' ? '✅ Completed' : '⏳ Pending'}
                          </div>
                        </div>
                      </Popup>
                    </Marker>
                  );
                })}

                {currentTour?.keyPoints && currentTour.keyPoints.length > 1 && (
                  <Polyline
                    positions={currentTour.keyPoints.map(kp => [kp.latitude, kp.longitude])}
                    color="#10b981"
                    weight={4}
                    opacity={0.7}
                  />
                )}
              </MapContainer>
            </div>
          </div>
        </div>

        <div className="sidebar-section">
          <div className="stats-card">
            <div className="stats-header">
              <h3 className="stats-title">
                <span className="stats-icon">📊</span>
                Progress Stats
              </h3>
            </div>
            <div className="stats-body">
              <div className="stat-row">
                <span className="stat-label">Key Points</span>
                <span className="stat-value">
                  {activeSession.completedKeyPoints.length} / {currentTour?.keyPoints.length || 0}
                </span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Last Activity</span>
                <span className="stat-value-time">
                  {new Date(activeSession.lastActivity).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
            </div>
          </div>

          <div className="keypoints-card">
            <div className="keypoints-header">
              <h3 className="keypoints-title">
                <span className="keypoints-icon">📍</span>
                Checkpoints
              </h3>
            </div>
            <div className="keypoints-body">
              {currentTour?.keyPoints.map((keyPoint, index) => {
                const status = getKeyPointStatus(keyPoint);
                return (
                  <div key={keyPoint._id} className={`checkpoint-item ${status}`}>
                    <div className="checkpoint-marker">
                      {status === 'completed' ? '✅' : index + 1}
                    </div>
                    <div className="checkpoint-content">
                      <h4 className="checkpoint-name">{keyPoint.name}</h4>
                      <p className="checkpoint-desc">{keyPoint.description}</p>
                      {status === 'completed' && (
                        <small className="checkpoint-time">
                          ✓ {new Date(
                            activeSession.completedKeyPoints.find(cp => cp.keyPointId === keyPoint._id)?.completedAt || ''
                          ).toLocaleTimeString()}
                        </small>
                      )}
                    </div>
                    {status === 'pending' && (
                      <button
                        className="checkpoint-check-btn"
                        onClick={() => manualCompleteKeyPoint(keyPoint._id)}
                        title="Mark as visited"
                      >
                        ✓
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="actions-card">
            <button
              onClick={completeTour}
              className="btn-complete-tour"
              disabled={activeSession.completedKeyPoints.length !== (currentTour?.keyPoints.length || 0)}
            >
              <span className="btn-icon">🏆</span>
              Complete Tour
            </button>
            <button
              onClick={abandonTour}
              className="btn-abandon-tour"
            >
              <span className="btn-icon">✕</span>
              Abandon Tour
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TourExecution;