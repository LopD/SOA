// Haversine formula for calculating distance between two points
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c; // Distance in kilometers
}

// Calculate total tour distance from key points
export function calculateTourDistance(keyPoints: Array<{latitude: number, longitude: number}>): number {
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
}