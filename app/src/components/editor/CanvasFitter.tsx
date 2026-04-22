import React, { useState } from 'react';
import { View } from 'react-native';

type Props = { render: (w: number, h: number) => React.ReactNode };

/**
 * Measures its own box then hands the dimensions to `render` so children can
 * fit themselves to the available space without reading layout later.
 */
export function CanvasFitter({ render }: Props) {
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  return (
    <View
      onLayout={(e) =>
        setDims({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })
      }
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      {dims && render(dims.w, dims.h)}
    </View>
  );
}
