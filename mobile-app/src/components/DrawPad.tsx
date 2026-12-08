import { forwardRef, type ComponentRef, useCallback, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { colors, radius } from '../theme';
import { Button, Row } from './ui';

export interface DrawPadHandle {
  /** Chụp PNG nền trắng, nét đen; trả về đường dẫn file tạm hoặc null nếu chưa vẽ gì. */
  capture: () => Promise<string | null>;
  clear: () => void;
}

type Point = { x: number; y: number };
const SIZE_H = 260;

/** Bảng vẽ chữ Hán bằng ngón tay (tương đương DrawPad canvas của website). */
const DrawPad = forwardRef<DrawPadHandle, { onInkChange?: (hasInk: boolean) => void; onTouching?: (touching: boolean) => void }>(
  function DrawPad({ onInkChange, onTouching }, handle) {
    const [strokes, setStrokes] = useState<Point[][]>([]);
    const [width, setWidth] = useState(320);
    const shot = useRef<ComponentRef<typeof View>>(null);
    const strokesRef = useRef<Point[][]>([]);

    const commit = useCallback((next: Point[][]) => {
      const had = strokesRef.current.length > 0;
      strokesRef.current = next;
      setStrokes(next);
      if (had !== next.length > 0) onInkChange?.(next.length > 0);
    }, [onInkChange]);

    const clear = useCallback(() => commit([]), [commit]);

    useImperativeHandle(handle, () => ({
      clear,
      capture: async () => {
        if (strokesRef.current.length === 0 || !shot.current) return null;
        return captureRef(shot, { format: 'png', quality: 1, result: 'tmpfile' });
      },
    }), [clear]);

    const pan = useMemo(() => PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        onTouching?.(true);
        commit([...strokesRef.current, [{ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }]]);
      },
      onPanResponderMove: (e) => {
        const cur = strokesRef.current;
        if (cur.length === 0) return;
        const last = [...cur[cur.length - 1], { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }];
        commit([...cur.slice(0, -1), last]);
      },
      onPanResponderRelease: () => onTouching?.(false),
      onPanResponderTerminate: () => onTouching?.(false),
    }), [commit, onTouching]);

    const d = (pts: Point[]) => (pts.length === 1 ? `M ${pts[0].x} ${pts[0].y} l 0.1 0.1` : pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' '));

    return (
      <View style={{ gap: 8, alignItems: 'center' }}>
        <View style={{ width: '100%', height: SIZE_H, borderRadius: radius['2xl'], overflow: 'hidden', backgroundColor: colors['surface-container-low'] }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {/* Chỉ phần này được chụp: nền trắng + nét đen (model cần nét đen trên nền sáng). */}
          <View ref={shot} collapsable={false} style={{ width: '100%', height: SIZE_H, backgroundColor: '#ffffff' }}>
            <Svg width={width} height={SIZE_H}>
              {strokes.map((s, i) => <Path key={i} d={d(s)} stroke="#1a1c1b" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
            </Svg>
          </View>
          {/* Lưới mễ điền (không nằm trong ảnh gửi đi). */}
          <View pointerEvents="none" style={{ position: 'absolute', inset: 0, opacity: 0.2 }}>
            <Svg width={width} height={SIZE_H}>
              <Line x1={width / 2} y1={0} x2={width / 2} y2={SIZE_H} stroke={colors.primary} strokeWidth={1} />
              <Line x1={0} y1={SIZE_H / 2} x2={width} y2={SIZE_H / 2} stroke={colors.primary} strokeWidth={1} />
            </Svg>
          </View>
          <View style={{ position: 'absolute', inset: 0 }} {...pan.panHandlers} accessibilityLabel="Khung viết chữ Hán" />
        </View>
        <Row>
          <Button small variant="tonal" icon="layers_clear" label="Xoá nét vẽ" onPress={clear} disabled={strokes.length === 0} />
        </Row>
      </View>
    );
  }
);

export default DrawPad;
