// src/components/Map.native.tsx
import React, { useEffect, useRef } from "react";
import MapView, { LatLng, MapPressEvent, Marker, Region } from "react-native-maps";
import { Platform, StyleSheet } from "react-native";
import { Place } from "../types/Place";

export interface MapProps {
  region: Region;
  onRegionChangeComplete: (region: Region) => void;
  places: Place[];
  onMapPress: (event: MapPressEvent) => void;
  onMarkerPress: (place: Place) => void;
  isThisMyPlace?: (place: Place) => boolean;
  isPlaceVisited: (place: Place) => boolean;
  pickingLocation?: boolean;
  pickedCoordinate?: LatLng | null;
}

// Ce composant reçoit toutes les props nécessaires depuis MapScreen
export default function Map({ region, onRegionChangeComplete, places, onMapPress, onMarkerPress, isPlaceVisited, pickingLocation, pickedCoordinate }: MapProps) {
  const lastMarkerPress = useRef(-Infinity);
  const pendingMapPress = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelMapPress = () => {
    if (pendingMapPress.current !== null) {
      clearTimeout(pendingMapPress.current);
      pendingMapPress.current = null;
    }
  };
  useEffect(() => () => cancelMapPress(), []);
  useEffect(() => { cancelMapPress(); lastMarkerPress.current = -Infinity; return cancelMapPress; }, [pickingLocation]);

  const selectPlace = (place: Place) => {
    lastMarkerPress.current = Date.now();
    cancelMapPress();
    onMarkerPress(place);
  };

  const handleMapPress = (event: MapPressEvent) => {
    if (event.nativeEvent.action === 'marker-press') return;
    if (pickingLocation || Platform.OS !== 'ios') {
      onMapPress(event);
      return;
    }
    // MapKit uses separate native gestures for the map and its annotations.
    // stopPropagation alone cannot cancel a map gesture from the same tap.
    if (Date.now() - lastMarkerPress.current < 400) return;
    event.persist();
    cancelMapPress();
    pendingMapPress.current = setTimeout(() => {
      pendingMapPress.current = null;
      onMapPress(event);
    }, 250);
  };

  return (
    <MapView
      style={StyleSheet.absoluteFill}
      region={region}
      onRegionChangeComplete={onRegionChangeComplete}
      onPress={handleMapPress}
      showsUserLocation
      showsMyLocationButton={false}
      toolbarEnabled={false}
    >
      {places.map((p) => (
        <Marker
          key={p.id}
          stopPropagation
          // Classic iOS pins avoid MKMarkerAnnotationView's automatic decluttering.
          useLegacyPinView={Platform.OS === 'ios'}
          coordinate={{ latitude: p.lat, longitude: p.lng }}
          pinColor={isPlaceVisited(p) ? "green" : "red"} // Correction: Utilise la fonction isPlaceVisited
          onPress={(e) => {
            e.stopPropagation();
            selectPlace(p);
          }}
          onSelect={Platform.OS === 'ios' ? () => selectPlace(p) : undefined}
        />
      ))}
      {pickingLocation && pickedCoordinate && <Marker
        key="suggestion-location"
        coordinate={pickedCoordinate}
        pinColor="#ff8c00"
        useLegacyPinView={Platform.OS === 'ios'}
        stopPropagation
        onPress={event => event.stopPropagation()}
      />}
    </MapView>
  );
}
