/**
 * The one drawing function of the iPhone widgets and the next-prayer Live Activity. It runs inside the widget
 * extension from its own source text (`'widget'`), so it can use nothing outside itself but the SwiftUI views.
 * It only draws the tree of rows, columns, pictures and countdown that `iosModel.ts` worked out.
 */
import { HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  activityBackgroundTint,
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  padding,
  renderingMode,
  resizable,
  shapes,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, createWidget, type LiveActivity, type LiveActivityFactory, type Widget } from 'expo-widgets';

import { IOS_WIDGETS, type IosWidgetName } from './iosModel';

/** The painted tree, with each picture's file name in place of its description. */
export type Drawn = Record<string, any>;
export type WidgetProps = { dir: string; bg: string | string[] | null; sys: Drawn; lock?: Drawn };
/** The Live Activity's parts: the lock screen and the Dynamic Island. */
export type LiveProps = { dir: string; banner: Drawn; mark: Drawn; time: Drawn };

function draw(props: any, env: any): any {
  'widget';
  const live = props.banner !== undefined;
  const dark = live || env.colorScheme !== 'light';
  const pick = (v: any) => (Array.isArray(v) ? v[dark ? 0 : 1] : v);
  const node = (n: any, key: number): any => {
    if (n.t === 'space') return <Spacer key={key} minLength={0} />;
    if (n.t === 'img') {
      const m: any[] = [resizable()];
      if (n.tint) m.push(renderingMode('template'), foregroundStyle(pick(n.tint)));
      m.push(n.cover ? frame({ maxWidth: Infinity, maxHeight: Infinity }) : frame({ width: n.w, height: n.h }));
      if (n.label) m.push(accessibilityLabel(n.label));
      return <Image key={key} uiImage={props.dir + pick(n.src)} modifiers={m} />;
    }
    if (n.t === 'sym') return <Image key={key} systemName={n.name} size={n.size} color={pick(n.color)} />;
    if (n.t === 'timer') {
      return (
        <Text
          key={key}
          timerInterval={{ lower: new Date(Math.min(n.fromMs, n.toMs)), upper: new Date(n.toMs) }}
          countsDown
          modifiers={[
            font({ size: n.size, weight: 'bold' }),
            monospacedDigit(),
            foregroundStyle(pick(n.color)),
            multilineTextAlignment('center'),
            minimumScaleFactor(0.6),
            frame({ width: Math.round(n.size * 4.6) }),
          ]}
        />
      );
    }
    const m: any[] = [];
    if (n.pad) m.push(padding({ top: n.pad[0], leading: n.pad[1], bottom: n.pad[2], trailing: n.pad[3] }));
    if (n.w) m.push(frame({ width: n.w }));
    const side = n.align === 'trailing' ? 'trailing' : n.align === 'center' || n.t !== 'col' ? 'center' : 'leading';
    if (n.fillW) m.push(frame({ maxWidth: Infinity, alignment: side }));
    if (n.fillH) m.push(frame({ maxHeight: Infinity }));
    if (n.pill) {
      m.push(background({ type: 'linearGradient', colors: ['#F7DE9A', '#DDAF55'], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } }, shapes.capsule()));
    }
    const children = n.ch.map(node);
    if (n.t === 'row') return <HStack key={key} spacing={n.gap || 0} modifiers={m}>{children}</HStack>;
    if (n.t === 'col') return <VStack key={key} spacing={n.gap || 0} alignment={n.align || 'leading'} modifiers={m}>{children}</VStack>;
    return <ZStack key={key} modifiers={m}>{children}</ZStack>;
  };

  if (live) {
    return {
      banner: <VStack modifiers={[activityBackgroundTint('#0E2620'), padding({ all: 12 })]}>{node(props.banner, 0)}</VStack>,
      compactLeading: node(props.mark, 0),
      compactTrailing: node(props.time, 0),
      minimal: node(props.mark, 0),
      expandedLeading: node(props.mark, 0),
      expandedTrailing: node(props.time, 0),
      expandedBottom: node(props.banner, 0),
    };
  }
  // On the lock screen Apple draws the widget itself, in one tone, with no background of its own.
  const lock = env.widgetFamily === 'accessoryRectangular';
  const root: any[] = [containerBackground(lock ? '#00000000' : dark ? '#0E2620' : '#F6EEDB', 'widget')];
  return (
    <ZStack modifiers={root}>
      {!lock && props.bg ? <Image uiImage={props.dir + pick(props.bg)} modifiers={[resizable(), frame({ maxWidth: Infinity, maxHeight: Infinity })]} /> : null}
      {node(lock && props.lock ? props.lock : props.sys, 1)}
    </ZStack>
  );
}

export const widgets = Object.fromEntries(IOS_WIDGETS.map((name) => [name, createWidget<WidgetProps>(name, draw)])) as Record<IosWidgetName, Widget<WidgetProps>>;

export const nextPrayerActivity = createLiveActivity<LiveProps>('NextPrayer', draw) as LiveActivityFactory<LiveProps>;
export type { LiveActivity };
