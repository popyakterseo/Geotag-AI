import React, { useEffect, useRef, useState, useCallback } from 'react';
import type { GeoLocation } from '../types';

interface MapDisplayProps {
  location: GeoLocation | null;
  onLocationChange: (newLocation: GeoLocation) => void;
}

// --- SVG Icon Components ---
const SearchIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
    </svg>
);

const LoadingSpinner: React.FC<{ className?: string }> = ({ className }) => (
    <div className={`animate-spin rounded-full border-b-2 border-white ${className}`}></div>
);

const LocationPinIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className={className}>
        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
    </svg>
);


const MapDisplay: React.FC<MapDisplayProps> = ({ location, onLocationChange }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const geojsonLayerRef = useRef<any>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);


  // --- Search and Geocoding Logic ---
  const searchOnNominatim = useCallback(async (query: string) => {
    if (!query.trim()) return;

    setIsSearching(true);
    setSearchError(null);
    setShowSuggestions(false);

    try {
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&polygon_geojson=1&q=${encodeURIComponent(query)}`);
        if (!response.ok) throw new Error('Network response was not ok');
        
        const data = await response.json();
        if (data && data.length > 0) {
            if (markerRef.current) mapRef.current.removeLayer(markerRef.current);
            if (geojsonLayerRef.current) mapRef.current.removeLayer(geojsonLayerRef.current);
            markerRef.current = null;
            geojsonLayerRef.current = null;

            const result = data[0];
            const { lat, lon } = result;

            if (result.geojson && result.boundingbox) {
                geojsonLayerRef.current = window.L.geoJSON(result.geojson, {
                    style: { color: "#2dd4bf", weight: 2, opacity: 0.9, fillColor: "#2dd4bf", fillOpacity: 0.2 }
                }).addTo(mapRef.current);
                
                const bounds: [[number, number], [number, number]] = [
                    [parseFloat(result.boundingbox[0]), parseFloat(result.boundingbox[2])],
                    [parseFloat(result.boundingbox[1]), parseFloat(result.boundingbox[3])]
                ];
                mapRef.current.fitBounds(bounds);
            }
            
            onLocationChange({ latitude: parseFloat(lat), longitude: parseFloat(lon) });
        } else {
            setSearchError('Location not found. Please try another query.');
        }
    } catch (error) {
        console.error('Failed to search for location:', error);
        setSearchError('An error occurred while searching.');
    } finally {
        setIsSearching(false);
    }
  }, [onLocationChange]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    searchOnNominatim(searchQuery);
  };

  const handleSuggestionClick = (suggestion: any) => {
      setSearchQuery(suggestion.display_name);
      setShowSuggestions(false);
      searchOnNominatim(suggestion.display_name);
  };

  // --- Effects ---
  
  // Debounced fetch for autocomplete suggestions using Nominatim
  useEffect(() => {
    if (!searchQuery.trim()) {
      setShowSuggestions(false);
      return;
    }

    const fetchSuggestions = async () => {
      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(searchQuery)}`);
        if (!response.ok) {
          throw new Error('Network response was not ok');
        }
        const data = await response.json();
        if (data && data.length > 0) {
            setSuggestions(data);
            setShowSuggestions(true);
        } else {
            setSuggestions([]);
            setShowSuggestions(false);
        }
      } catch (error) {
        console.error('Failed to fetch suggestions:', error);
        setSuggestions([]);
        setShowSuggestions(false);
      }
    };

    const handler = setTimeout(fetchSuggestions, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);


  // Handle clicks outside search to close suggestions
  useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
          if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
              setShowSuggestions(false);
          }
      };
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Initialize map
  useEffect(() => {
    if (mapContainerRef.current && !mapRef.current) {
      mapRef.current = window.L.map(mapContainerRef.current).setView([20, 0], 2);
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(mapRef.current);
    }
  }, []);

  // Set up map click handler
  useEffect(() => {
    if (!mapRef.current) return;
    
    const handleClick = (e: any) => {
      if (geojsonLayerRef.current) {
        mapRef.current.removeLayer(geojsonLayerRef.current);
        geojsonLayerRef.current = null;
      }
      const { lat, lng } = e.latlng;
      onLocationChange({ latitude: lat, longitude: lng });
    };

    mapRef.current.on('click', handleClick);
    return () => { if (mapRef.current) mapRef.current.off('click', handleClick); };
  }, [onLocationChange]);


  // Update map view and marker when location changes
  useEffect(() => {
    if (geojsonLayerRef.current && mapRef.current.hasLayer(geojsonLayerRef.current)) return;

    if (mapRef.current && location) {
      const newPosition: [number, number] = [location.latitude, location.longitude];
      mapRef.current.setView(newPosition, 13);
      if (markerRef.current) markerRef.current.setLatLng(newPosition);
      else markerRef.current = window.L.marker(newPosition).addTo(mapRef.current);
      markerRef.current.bindPopup(`Lat: ${location.latitude.toFixed(4)}, Lng: ${location.longitude.toFixed(4)}`).openPopup();
    } else if (mapRef.current && !location) {
        if(markerRef.current) mapRef.current.removeLayer(markerRef.current);
        if(geojsonLayerRef.current) mapRef.current.removeLayer(geojsonLayerRef.current);
        markerRef.current = null;
        geojsonLayerRef.current = null;
        mapRef.current.setView([20, 0], 2);
    }
  }, [location]);


  // --- Render ---
  return (
    <div className="h-full w-full bg-gray-800 rounded-lg shadow-lg overflow-hidden relative">
      <div ref={mapContainerRef} className="h-full w-full" />
      <div ref={searchContainerRef} className="absolute top-3 right-3 left-3 sm:left-auto sm:w-full sm:max-w-xs z-[1000]">
        <form onSubmit={handleFormSubmit} className="flex items-center bg-gray-800/70 backdrop-blur-sm rounded-lg shadow-md p-1.5 relative">
            <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (searchError) setSearchError(null);
                }}
                onFocus={() => setShowSuggestions(searchQuery.trim().length > 0 && suggestions.length > 0)}
                placeholder="Search for a location..."
                className="flex-grow bg-transparent border-none text-white placeholder-gray-400 focus:ring-0 text-sm px-2 py-1"
                disabled={isSearching}
                autoComplete="off"
            />
            <button type="submit" className="p-2 text-gray-300 hover:text-teal-400 transition-colors disabled:opacity-50 disabled:cursor-wait" aria-label="Search" disabled={isSearching}>
                {isSearching ? <LoadingSpinner className="h-5 w-5"/> : <SearchIcon className="h-5 w-5" />}
            </button>
        </form>

        {showSuggestions && suggestions.length > 0 && (
            <div className="bg-gray-800/90 backdrop-blur-sm rounded-lg shadow-lg mt-2 overflow-hidden border border-gray-700">
                <ul>
                    {suggestions.map((suggestion) => {
                        const mainText = suggestion.display_name.split(',')[0];
                        const secondaryText = suggestion.display_name.substring(mainText.length + 1).trim();
                        return (
                            <li
                                key={suggestion.place_id}
                                onClick={() => handleSuggestionClick(suggestion)}
                                className="px-4 py-3 flex items-center cursor-pointer hover:bg-teal-500/20 transition-colors"
                            >
                                <LocationPinIcon className="h-5 w-5 mr-4 text-gray-400"/>
                                <div className="text-sm">
                                    <span className="font-semibold text-gray-200">{mainText}</span>
                                    {secondaryText && <span className="block text-xs text-gray-400">{secondaryText}</span>}
                                </div>
                            </li>
                        )
                    })}
                </ul>
            </div>
        )}
        
        {searchError && (
            <div className="mt-2 text-center text-sm text-red-400 bg-red-900/50 backdrop-blur-sm p-2 rounded-md">
                {searchError}
            </div>
        )}
      </div>
    </div>
  );
};

export default MapDisplay;
