import { memo, useMemo } from 'react';
import { usePhotoStore } from '../../../store/usePhotoStore';
import UniverseView from '../../astronomy/UniverseView';
import CyberSkeleton from '../../ui/CyberSkeleton';

interface PhotoGridProps {
  onAlbums: () => void;
  onUpload: () => void;
  onTimeline: () => void;
  blocked: boolean;
  onPhotoClick: (photoId: string) => void;
}

const PhotoGrid = memo((props: PhotoGridProps) => {
  const { getFilteredPhotos, isLoading, photos: all, currentAlbumId, searchQuery, sortOption, filterTags } = usePhotoStore();
  // The store getter itself stays stable across library and filter changes.
  const photos = useMemo(getFilteredPhotos, [getFilteredPhotos, all, currentAlbumId, searchQuery, sortOption, filterTags]);

  return (
    <div className="h-full relative">
      {isLoading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <CyberSkeleton variant="planet" count={8} />
        </div>
      )}

      <UniverseView photos={photos} {...props} />
    </div>
  );
});

PhotoGrid.displayName = 'PhotoGrid';

export default PhotoGrid;
