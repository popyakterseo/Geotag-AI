import React, { useState, useCallback, useMemo } from 'react';
import MapDisplay from './components/MapDisplay';
import { generateCaption } from './services/geminiService';
import type { GeoLocation } from './types';

// --- Helper Functions ---
const dmsToDecimal = (gpsData: number[], ref: string): number => {
    const degrees = gpsData[0] || 0;
    const minutes = gpsData[1] || 0;
    const seconds = gpsData[2] || 0;
    let decimal = degrees + minutes / 60 + seconds / 3600;
    if (ref === 'S' || ref === 'W') {
        decimal = -decimal;
    }
    return decimal;
};

const degToDmsRational = (deg: number): [[number, number], [number, number], [number, number]] => {
    const absolute = Math.abs(deg);
    const d = Math.floor(absolute);
    const minFloat = (absolute - d) * 60;
    const m = Math.floor(minFloat);
    const secFloat = (minFloat - m) * 60;
    const s = Math.round(secFloat * 100);
    return [[d, 1], [m, 1], [s, 100]];
};


interface ImageMetadata {
    location: GeoLocation | null;
    date: string | null;
}

const extractImageMetadata = (file: File): Promise<ImageMetadata> => {
    return new Promise((resolve) => {
        window.EXIF.getData(file, function(this: any) {
            const lat = window.EXIF.getTag(this, "GPSLatitude");
            const lon = window.EXIF.getTag(this, "GPSLongitude");
            const latRef = window.EXIF.getTag(this, "GPSLatitudeRef");
            const lonRef = window.EXIF.getTag(this, "GPSLongitudeRef");

            let location: GeoLocation | null = null;
            if (lat && lon && latRef && lonRef) {
                const latitude = dmsToDecimal(lat, latRef);
                const longitude = dmsToDecimal(lon, lonRef);
                location = { latitude, longitude };
            }
            
            const dateTimeOriginal = window.EXIF.getTag(this, "DateTimeOriginal");
            let date: string | null = null;
            if (dateTimeOriginal) {
                // EXIF format is "YYYY:MM:DD HH:MM:SS"
                const parts = dateTimeOriginal.split(' ')[0].split(':');
                if (parts.length === 3) {
                    date = `${parts[1]}/${parts[2]}/${parts[0]}`; // Convert to mm/dd/yyyy
                }
            }

            resolve({ location, date });
        });
    });
};

// --- Icon Components ---
const UploadIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5a4.5 4.5 0 0 1-1.41-8.775 5.25 5.25 0 0 1 10.233-2.33 3 3 0 0 1 3.758 3.848A3.752 3.752 0 0 1 18 19.5H6.75Z" />
    </svg>
);

const LocationIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z" />
    </svg>
);

const WandIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.53 16.122a3 3 0 0 0-3.122-3.122l-1.99 1.99a3 3 0 0 0 3.122 3.122l1.99-1.99ZM12 2.25a8.967 8.967 0 0 1 8.967 8.967c0 4.953-4.014 8.967-8.967 8.967S3.033 16.17 3.033 11.217A8.967 8.967 0 0 1 12 2.25Zm0 16.516a7.467 7.467 0 0 0 7.467-7.467A7.467 7.467 0 0 0 12 3.75a7.467 7.467 0 0 0-7.467 7.467 7.467 7.467 0 0 0 7.467 7.467Z" />
    </svg>
);

const InfoIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
    </svg>
);

const DownloadIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
    </svg>
);

const ShareIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 1 0 0 2.186m0-2.186c.195.025.39.042.586.042h4.414c.196 0 .39-.017.586-.042m-5.586 0a2.251 2.251 0 0 1 2.25-2.25H15m-2.25-2.25a2.25 2.25 0 0 0-2.25-2.25H7.217m0 0a2.25 2.25 0 1 0 0 4.5m5.586 0a2.25 2.25 0 1 1 0-4.5m0 4.5a2.25 2.25 0 0 1 2.25 2.25m-15 0a2.25 2.25 0 1 1 0-4.5m0 4.5a2.25 2.25 0 0 1 2.25 2.25M15 12a2.25 2.25 0 1 1 0 4.5m0-4.5a2.25 2.25 0 0 0-2.25 2.25m-2.25 2.25a2.25 2.25 0 0 0 2.25 2.25m-15 0a2.25 2.25 0 1 0 0-4.5m0 4.5a2.25 2.25 0 0 0 2.25 2.25" />
    </svg>
);


// --- Main App Component ---
export default function App() {
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [location, setLocation] = useState<GeoLocation | null>(null);
    const [caption, setCaption] = useState<string>('');
    const [imageTitle, setImageTitle] = useState('');
    const [tags, setTags] = useState('');
    const [metaDescription, setMetaDescription] = useState('');
    const [date, setDate] = useState('');
    const [error, setError] = useState<string>('');
    const [isProcessingGeo, setIsProcessingGeo] = useState(false);
    const [isGeneratingCaption, setIsGeneratingCaption] = useState(false);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [isGeneratingShareImage, setIsGeneratingShareImage] = useState(false);
    const [shareImageUrl, setShareImageUrl] = useState('');


    const handleImageUpload = useCallback(async (file: File) => {
        setIsProcessingGeo(true);
        setError('');
        setCaption('');
        setLocation(null);
        setImageTitle('');
        setTags('');
        setMetaDescription('');
        setDate('');

        setImageFile(file);
        setImageUrl(URL.createObjectURL(file));

        try {
            const metadata = await extractImageMetadata(file);
            if (metadata.location) {
                setLocation(metadata.location);
            } else {
                setError('No geolocation data found in this image.');
            }
            if (metadata.date) {
                setDate(metadata.date);
            } else {
                // Set to current date if no EXIF date is found
                const today = new Date();
                const mm = String(today.getMonth() + 1).padStart(2, '0');
                const dd = String(today.getDate()).padStart(2, '0');
                const yyyy = today.getFullYear();
                setDate(`${mm}/${dd}/${yyyy}`);
            }
        } catch (err) {
            setError('Could not read image metadata.');
            console.error(err);
        } finally {
            setIsProcessingGeo(false);
        }
    }, []);

    const handleLocationChange = useCallback((newLocation: GeoLocation) => {
        setLocation(newLocation);
        // When location is set manually, clear the "no geo data" error message.
        if (error === 'No geolocation data found in this image.') {
            setError('');
        }
    }, [error]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            handleImageUpload(e.target.files[0]);
        }
    };

    const handleGenerateCaption = async () => {
        if (!imageFile) return;
        setIsGeneratingCaption(true);
        setCaption('');
        const result = await generateCaption(imageFile);
        setCaption(result);
        setIsGeneratingCaption(false);
    };

    const handleDownload = useCallback((format: 'jpeg' | 'webp') => {
        if (!imageUrl || !imageFile) return;
        setError('');

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            setError('Could not process image for download.');
            return;
        }

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0);

            const baseName = imageTitle.trim().replace(/\s+/g, '-') || imageFile.name.split('.').slice(0, -1).join('.');

            if (format === 'jpeg') {
                if (!location) {
                    setError('Cannot add geotag. Please set a location on the map first.');
                    return;
                }

                const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.92);

                const exifObj = { "GPS": {} };
                exifObj.GPS[window.piexif.GPSIFD.GPSLatitudeRef] = location.latitude < 0 ? 'S' : 'N';
                exifObj.GPS[window.piexif.GPSIFD.GPSLatitude] = degToDmsRational(location.latitude);
                exifObj.GPS[window.piexif.GPSIFD.GPSLongitudeRef] = location.longitude < 0 ? 'W' : 'E';
                exifObj.GPS[window.piexif.GPSIFD.GPSLongitude] = degToDmsRational(location.longitude);

                try {
                    const exifBytes = window.piexif.dump(exifObj);
                    const newImageDataUrl = window.piexif.insert(exifBytes, jpegDataUrl);
                    
                    const link = document.createElement('a');
                    link.href = newImageDataUrl;
                    link.download = `${baseName}.jpg`;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);

                } catch(e) {
                    console.error("PiexifJS error:", e);
                    setError('Failed to embed geolocation data.');
                }

            } else if (format === 'webp') {
                canvas.toBlob(async (blob) => {
                    if (!blob) {
                        setError('Failed to convert image to WebP.');
                        return;
                    }
                    if (!location) {
                        setError('Cannot add geotag. Please set a location on the map first.');
                        return;
                    }
            
                    try {
                        // 1. Create EXIF payload from location
                        const exifObj = { "GPS": {} };
                        exifObj.GPS[window.piexif.GPSIFD.GPSLatitudeRef] = location.latitude < 0 ? 'S' : 'N';
                        exifObj.GPS[window.piexif.GPSIFD.GPSLatitude] = degToDmsRational(location.latitude);
                        exifObj.GPS[window.piexif.GPSIFD.GPSLongitudeRef] = location.longitude < 0 ? 'W' : 'E';
                        exifObj.GPS[window.piexif.GPSIFD.GPSLongitude] = degToDmsRational(location.longitude);
                        
                        const exifBytesStr = window.piexif.dump(exifObj);
                        const tiffHeaderOffset = 6; // "Exif\0\0"
                        const exifTiffPayloadStr = exifBytesStr.slice(tiffHeaderOffset);
                        const exifTiffBytes = new Uint8Array(exifTiffPayloadStr.length);
                        for (let i = 0; i < exifTiffPayloadStr.length; i++) {
                            exifTiffBytes[i] = exifTiffPayloadStr.charCodeAt(i);
                        }

                        // 2. Prepare the full EXIF chunk for WebP
                        const exifPayloadSize = exifTiffBytes.length;
                        const exifChunkPadding = exifPayloadSize % 2 === 1 ? 1 : 0;
                        const exifChunkSize = 4 + 4 + exifPayloadSize + exifChunkPadding;
                        const exifChunkBuffer = new ArrayBuffer(exifChunkSize);
                        const exifChunkBytes = new Uint8Array(exifChunkBuffer);
                        const exifChunkDataView = new DataView(exifChunkBuffer);
                        
                        exifChunkDataView.setUint32(0, 0x45584946, false); // 'EXIF' (big-endian)
                        exifChunkDataView.setUint32(4, exifPayloadSize, true); // payload size (little-endian)
                        exifChunkBytes.set(exifTiffBytes, 8);
                        if (exifChunkPadding === 1) {
                            exifChunkBytes[exifChunkSize - 1] = 0; // Add padding byte if needed
                        }
            
                        // 3. Parse original WebP file to find insertion point
                        const webpBuffer = await blob.arrayBuffer();
                        const webpBytes = new Uint8Array(webpBuffer);

                        let insertionPoint = -1;
                        let hasVp8x = false;
                        let offset = 12; // Start after 'RIFF....WEBP'

                        while (offset < webpBytes.length) {
                            const chunkHeaderStart = offset;
                            const fourcc = String.fromCharCode.apply(null, webpBytes.subarray(offset, offset + 4) as any);
                            offset += 4;
                            const chunkSize = new DataView(webpBytes.buffer).getUint32(offset, true);
                            offset += 4;

                            if (fourcc === 'VP8X') {
                                hasVp8x = true;
                                webpBytes[offset] |= 0b00001000; // Set EXIF flag on VP8X chunk
                                insertionPoint = chunkHeaderStart + 8 + chunkSize + (chunkSize % 2);
                                break;
                            }
                            offset += chunkSize + (chunkSize % 2);
                        }
                        
                        if (!hasVp8x) {
                           setError('Cannot add geotag. The generated WebP is not in a compatible format (Extended). Please try JPG.');
                           return;
                        }

                        // 4. Assemble the new file
                        const newFileSize = webpBytes.length + exifChunkSize;
                        const newWebpBuffer = new ArrayBuffer(newFileSize);
                        const newWebpBytes = new Uint8Array(newWebpBuffer);

                        // Copy original data up to insertion point
                        newWebpBytes.set(webpBytes.subarray(0, insertionPoint), 0);
                        // Add the new EXIF chunk
                        newWebpBytes.set(exifChunkBytes, insertionPoint);
                        // Add the rest of the original data
                        newWebpBytes.set(webpBytes.subarray(insertionPoint), insertionPoint + exifChunkSize);
            
                        // 5. Update RIFF header with the new total file size
                        const finalDataView = new DataView(newWebpBytes.buffer);
                        finalDataView.setUint32(4, newFileSize - 8, true);
            
                        // 6. Create blob and download
                        const newBlob = new Blob([newWebpBuffer], { type: 'image/webp' });
                        const link = document.createElement('a');
                        link.href = URL.createObjectURL(newBlob);
                        link.download = `${baseName}.webp`;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                        URL.revokeObjectURL(link.href);
            
                    } catch (e) {
                        console.error("Error embedding geotag in WebP:", e);
                        setError('Failed to embed geolocation data into WebP file.');
                    }
                }, 'image/webp', 0.9);
            }
        };
        img.onerror = () => {
            setError('Failed to load image for conversion.');
        };
        img.src = imageUrl;
    }, [imageUrl, imageFile, imageTitle, location]);


    const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newTitle = e.target.value;
        setImageTitle(newTitle);
        setTags(newTitle);
        setMetaDescription(newTitle);
    };

    const handleGenerateShareImage = async () => {
        if (!imageUrl || !location) {
            setError("An image and location are required to create a share card.");
            return;
        }

        setIsGeneratingShareImage(true);
        setIsShareModalOpen(true);
        setShareImageUrl('');

        const loadImage = (src: string): Promise<HTMLImageElement> => new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'Anonymous';
            img.onload = () => resolve(img);
            img.onerror = (e) => reject(e);
            img.src = src;
        });

        const wrapText = (context: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) => {
            const words = text.split(' ');
            let line = '';
            for (let n = 0; n < words.length; n++) {
                const testLine = line + words[n] + ' ';
                const metrics = context.measureText(testLine);
                const testWidth = metrics.width;
                if (testWidth > maxWidth && n > 0) {
                    context.fillText(line, x, y);
                    line = words[n] + ' ';
                    y += lineHeight;
                } else {
                    line = testLine;
                }
            }
            context.fillText(line, x, y);
        };

        try {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error("Could not get canvas context.");

            const userImg = await loadImage(imageUrl);

            // Static map from OpenStreetMap
            const zoom = 13;
            const mapWidth = 800;
            const mapHeight = 400;
            const lon = location.longitude;
            const lat = location.latitude;
            const R = 6378137;
            const x = R * lon * Math.PI / 180;
            const y = R * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
            const TILE_SIZE = 256;
            const res = 2 * Math.PI * R / TILE_SIZE / Math.pow(2, zoom);
            const bbox_x1 = x - res * mapWidth / 2;
            const bbox_y1 = y - res * mapHeight / 2;
            const bbox_x2 = x + res * mapWidth / 2;
            const bbox_y2 = y + res * mapHeight / 2;
            const bbox_lon1 = bbox_x1 / R * 180 / Math.PI;
            const bbox_lat1 = (2 * Math.atan(Math.exp(bbox_y1/R)) - Math.PI/2) * 180 / Math.PI;
            const bbox_lon2 = bbox_x2 / R * 180 / Math.PI;
            const bbox_lat2 = (2 * Math.atan(Math.exp(bbox_y2/R)) - Math.PI/2) * 180 / Math.PI;
            
            const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox_lon1}%2C${bbox_lat1}%2C${bbox_lon2}%2C${bbox_lat2}&layer=mapnik&marker=${lat}%2C${lon}`;
            // OSM now blocks direct image export, we need a different provider for static maps.
            // Using a simple tile as a placeholder. A proper implementation might need a dedicated static map service.
            const staticMapUrl = `https://tile.openstreetmap.org/${zoom}/${Math.floor((lon + 180) / 360 * Math.pow(2, zoom))}/${Math.floor((1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * Math.pow(2, zoom))}.png`;

            // Let's use a service that allows static map generation, like Stamen, but it's often down.
            // A more robust solution is needed, but for now we'll use a tile and marker.
            const mapBoxWidth = 800;
            const mapBoxHeight = 400;
            const mapImg = await loadImage(`https://api.mapbox.com/styles/v1/mapbox/streets-v11/static/pin-s+000(${lon},${lat})/${lon},${lat},${zoom},0/${mapBoxWidth}x${mapBoxHeight}?access_token=pk.eyJ1IjoiZHVtbXl1c2VyZm9yZXhhbXBsZSIsImEiOiJjbHg1bnk2b3gwNWE2MmtwZzNnMmR0cjNrIn0.3e-I-cI5J2-nFhN2sW_H_Q`);

            // --- Canvas Setup ---
            const PADDING = 40;
            const cardWidth = mapBoxWidth + PADDING * 2;
            const aspectRatio = userImg.height / userImg.width;
            const userImgHeight = cardWidth * aspectRatio;
            const cardHeight = userImgHeight + mapBoxHeight + PADDING * 5; // Extra padding for text

            canvas.width = cardWidth;
            canvas.height = cardHeight;

            // Background
            ctx.fillStyle = '#111827'; // bg-gray-900
            ctx.fillRect(0, 0, cardWidth, cardHeight);

            // Draw user image
            ctx.drawImage(userImg, 0, 0, cardWidth, userImgHeight);
            
            // Draw map image
            const mapY = userImgHeight + PADDING;
            ctx.drawImage(mapImg, PADDING, mapY, mapBoxWidth, mapBoxHeight);
            
            // --- Draw Text ---
            let currentY = mapY + mapBoxHeight + PADDING * 1.5;
            
            // Title
            ctx.fillStyle = '#2dd4bf'; // text-teal-400
            ctx.font = 'bold 48px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(imageTitle || 'Untitled', cardWidth / 2, currentY);
            currentY += 60;

            // Location
            ctx.fillStyle = '#D1D5DB'; // text-gray-300
            ctx.font = '24px monospace';
            const latStr = `Lat: ${location.latitude.toFixed(5)}`;
            const lonStr = `Lon: ${location.longitude.toFixed(5)}`;
            ctx.fillText(`${latStr} | ${lonStr}`, cardWidth / 2, currentY);
            currentY += 40;
            
            // Caption
            ctx.fillStyle = '#9CA3AF'; // text-gray-400
            ctx.font = 'italic 22px sans-serif';
            wrapText(ctx, caption || "No caption generated.", cardWidth / 2, currentY, cardWidth - PADDING * 2, 30);

            // Set the generated image to state
            setShareImageUrl(canvas.toDataURL('image/png'));
            
        } catch (err) {
            console.error("Failed to generate share image:", err);
            setError("Could not generate the shareable image. The map service may be unavailable.");
        } finally {
            setIsGeneratingShareImage(false);
        }
    };
    
    const downloadShareImage = (format: 'jpeg' | 'png') => {
        if (!shareImageUrl) return;
        const link = document.createElement('a');
        link.href = shareImageUrl;
        const baseName = imageTitle.trim().replace(/\s+/g, '-') || 'geotag-ai-share';
        link.download = `${baseName}.${format}`;
        
        if (format === 'jpeg') {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const img = new Image();
            img.onload = () => {
                canvas.width = img.width;
                canvas.height = img.height;
                ctx?.drawImage(img, 0, 0);
                link.href = canvas.toDataURL('image/jpeg', 0.9);
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
            img.src = shareImageUrl;
        } else {
             document.body.appendChild(link);
             link.click();
             document.body.removeChild(link);
        }
    };

    const hasImage = useMemo(() => !!imageFile, [imageFile]);

    return (
        <div className="min-h-screen bg-gray-900 text-gray-200 font-sans flex flex-col">
            <header className="py-4 px-8 bg-gray-900/80 backdrop-blur-sm border-b border-gray-700 shadow-lg">
                <h1 className="text-2xl font-bold text-teal-400 tracking-wider">GeoTag AI</h1>
                <p className="text-sm text-gray-400">Upload an image to discover its location and get an AI-powered caption.</p>
            </header>

            <main className="flex-grow grid grid-cols-1 lg:grid-cols-2 gap-6 p-6">
                {/* Left Panel */}
                <div className="bg-gray-800 rounded-lg shadow-2xl p-6 flex flex-col space-y-6 overflow-y-auto">
                    {/* Image Uploader */}
                    <div className="flex-shrink-0">
                        <label htmlFor="file-upload" className="relative block w-full h-48 border-2 border-dashed border-gray-600 rounded-lg flex flex-col justify-center items-center text-gray-400 hover:border-teal-400 hover:text-teal-400 transition-colors cursor-pointer">
                            <input id="file-upload" type="file" className="sr-only" accept="image/jpeg,image/png" onChange={handleFileChange} disabled={isProcessingGeo} />
                            {isProcessingGeo ? (
                                <>
                                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-400"></div>
                                    <span className="mt-2 text-sm">Analyzing...</span>
                                </>
                            ) : (
                                <>
                                    <UploadIcon className="h-12 w-12" />
                                    <span className="mt-2 text-sm font-semibold">Click to upload or drag & drop</span>
                                    <span className="text-xs">JPEG or PNG images with EXIF data</span>
                                </>
                            )}
                        </label>
                    </div>

                    {/* Content Display */}
                    {hasImage && imageUrl && (
                        <div className="flex-grow flex flex-col space-y-6">
                            {/* Image Preview */}
                            <div className="w-full h-64 rounded-lg overflow-hidden ring-1 ring-gray-700">
                                <img src={imageUrl} alt="Uploaded preview" className="w-full h-full object-cover" />
                            </div>

                            {/* Geo Data */}
                            <div className="bg-gray-900/50 p-4 rounded-lg">
                                <h3 className="flex items-center text-lg font-semibold text-teal-400 mb-2">
                                    <LocationIcon className="h-5 w-5 mr-2" />
                                    Geolocation Data
                                </h3>
                                {location ? (
                                    <div className="text-sm font-mono grid grid-cols-2 gap-2">
                                        <span>Latitude:</span> <span className="text-gray-300">{location.latitude.toFixed(6)}</span>
                                        <span>Longitude:</span> <span className="text-gray-300">{location.longitude.toFixed(6)}</span>
                                    </div>
                                ) : (
                                    <p className="text-sm text-yellow-500">{error || 'No location data available.'}</p>
                                )}
                            </div>
                            
                            {/* Metadata Form */}
                            <div className="bg-gray-900/50 p-4 rounded-lg space-y-4">
                                <div>
                                    <label htmlFor="image-title" className="flex items-center text-sm font-semibold text-gray-300 mb-2">
                                        Image Title
                                        <InfoIcon className="h-4 w-4 ml-1.5 text-gray-500" />
                                    </label>
                                    <input
                                        type="text"
                                        id="image-title"
                                        value={imageTitle}
                                        onChange={handleTitleChange}
                                        placeholder="Enter image title"
                                        className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-sm text-white placeholder-gray-400 focus:ring-teal-500 focus:border-teal-500 transition"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="tags" className="flex items-center text-sm font-semibold text-gray-300 mb-2">
                                        Tags
                                        <InfoIcon className="h-4 w-4 ml-1.5 text-gray-500" />
                                    </label>
                                    <input
                                        type="text"
                                        id="tags"
                                        value={tags}
                                        onChange={(e) => setTags(e.target.value)}
                                        placeholder="Enter tags"
                                        className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-sm text-white placeholder-gray-400 focus:ring-teal-500 focus:border-teal-500 transition"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="meta-description" className="flex items-center text-sm font-semibold text-gray-300 mb-2">
                                        Meta description
                                        <InfoIcon className="h-4 w-4 ml-1.5 text-gray-500" />
                                    </label>
                                    <input
                                        type="text"
                                        id="meta-description"
                                        value={metaDescription}
                                        onChange={(e) => setMetaDescription(e.target.value)}
                                        placeholder="Enter description"
                                        className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-sm text-white placeholder-gray-400 focus:ring-teal-500 focus:border-teal-500 transition"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="date" className="flex items-center text-sm font-semibold text-gray-300 mb-2">
                                        Date
                                        <InfoIcon className="h-4 w-4 ml-1.5 text-gray-500" />
                                    </label>
                                    <input
                                        type="text"
                                        id="date"
                                        value={date}
                                        onChange={(e) => setDate(e.target.value)}
                                        placeholder="mm/dd/yyyy"
                                        className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-sm text-white placeholder-gray-400 focus:ring-teal-500 focus:border-teal-500 transition"
                                    />
                                </div>
                            </div>
                           
                            {/* Action Buttons */}
                            <div className="bg-gray-900/50 p-4 rounded-lg space-y-4">
                                <div>
                                    <h3 className="flex items-center text-lg font-semibold text-teal-400 mb-3">
                                        <DownloadIcon className="h-5 w-5 mr-2" />
                                        Download Geotagged Image
                                    </h3>
                                    <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-4">
                                        <button
                                            onClick={() => handleDownload('jpeg')}
                                            disabled={!hasImage}
                                            className="flex-1 bg-teal-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-teal-700 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                                        >
                                            Download as JPG
                                        </button>
                                        <button
                                            onClick={() => handleDownload('webp')}
                                            disabled={!hasImage}
                                            className="flex-1 bg-purple-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                                        >
                                            Download as WebP
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <h3 className="flex items-center text-lg font-semibold text-teal-400 mb-3">
                                        <ShareIcon className="h-5 w-5 mr-2" />
                                        Share
                                    </h3>
                                     <button
                                        onClick={handleGenerateShareImage}
                                        disabled={!hasImage || isGeneratingShareImage}
                                        className="w-full bg-indigo-600 text-white font-bold py-2 px-4 rounded-lg hover:bg-indigo-700 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                                    >
                                        {isGeneratingShareImage ? 'Creating...' : 'Create Shareable Image'}
                                    </button>
                                </div>
                            </div>


                            {/* AI Caption */}
                            <div className="bg-gray-900/50 p-4 rounded-lg flex-grow flex flex-col">
                                <h3 className="flex items-center text-lg font-semibold text-teal-400 mb-3">
                                    <WandIcon className="h-5 w-5 mr-2" />
                                    AI Generated Caption
                                </h3>
                                <div className="flex-grow min-h-[100px] text-gray-300 bg-gray-800 p-3 rounded-md text-sm italic">
                                    {isGeneratingCaption ? 'Generating...' : (caption || 'Click the button below to generate a caption.')}
                                </div>
                                <button
                                    onClick={handleGenerateCaption}
                                    disabled={!hasImage || isGeneratingCaption}
                                    className="mt-4 w-full bg-teal-500 text-white font-bold py-2 px-4 rounded-lg hover:bg-teal-600 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                                >
                                    {isGeneratingCaption ? (
                                        <>
                                         <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-3"></div>
                                         Generating...
                                        </>
                                    ) : 'Generate Caption'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Right Panel */}
                <div className="rounded-lg shadow-2xl overflow-hidden">
                    <MapDisplay location={location} onLocationChange={handleLocationChange} />
                </div>
            </main>

            {/* Share Modal */}
            {isShareModalOpen && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
                    <div className="bg-gray-800 rounded-lg shadow-2xl max-w-3xl w-full p-6 border border-gray-700 relative">
                        <button onClick={() => setIsShareModalOpen(false)} className="absolute top-3 right-3 text-gray-400 hover:text-white transition-colors">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>

                        <h2 className="text-2xl font-bold text-teal-400 mb-4">Share Your Geotagged Image</h2>
                        
                        <div className="bg-gray-900 p-4 rounded-md min-h-[400px] flex items-center justify-center">
                            {isGeneratingShareImage ? (
                                <div className="text-center">
                                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-teal-400 mx-auto"></div>
                                    <p className="mt-4 text-gray-300">Generating your share card...</p>
                                </div>
                            ) : shareImageUrl ? (
                                <img src={shareImageUrl} alt="Shareable preview" className="max-w-full max-h-[60vh] object-contain rounded-md" />
                            ) : (
                                <p className="text-red-400">{error || "Could not generate image."}</p>
                            )}
                        </div>

                        {!isGeneratingShareImage && shareImageUrl && (
                             <div className="mt-6 flex flex-col sm:flex-row gap-4">
                                <button onClick={() => downloadShareImage('png')} className="flex-1 bg-teal-600 text-white font-bold py-2.5 px-4 rounded-lg hover:bg-teal-700 transition-colors flex items-center justify-center gap-2">
                                    <DownloadIcon className="w-5 h-5" /> Download as PNG
                                </button>
                                <button onClick={() => downloadShareImage('jpeg')} className="flex-1 bg-purple-600 text-white font-bold py-2.5 px-4 rounded-lg hover:bg-purple-700 transition-colors flex items-center justify-center gap-2">
                                     <DownloadIcon className="w-5 h-5" /> Download as JPG
                                </button>
                             </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}