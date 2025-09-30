export interface GeoLocation {
  latitude: number;
  longitude: number;
}

// Declaration for libraries which attach to the window object
declare global {
  interface Window {
    EXIF: any;
    L: any;
    piexif: any;
  }
}
