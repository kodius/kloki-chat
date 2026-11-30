import { ScrollView, Text, View, type TextStyle } from "react-native";

import {
  katexExtent,
  type KatexNode,
  type KatexSpan,
  type KatexStyles,
} from "@/features/content/model/katex";

/**
 * A formula, laid out from KaTeX's own measurements.
 *
 * KaTeX has done the typesetting: its spans say, in em, how tall each line
 * is, how far each piece is raised and how much room is between pieces. Here
 * that is turned into views. Everything sits in rows aligned on the text
 * baseline; a strut is an empty view that gives its row a height above the
 * baseline and a depth below it.
 */

/** KaTeX sets math a little larger than the text around it. */
const SCALE = 1.21;

/** What text inherits down the tree; views don't pass it on by themselves. */
type Inherited = {
  /** Font size, in points: what one em is. */
  em: number;
  fontFamily: string;
  bold: boolean;
  italic: boolean;
  color: string;
};

/** Room under a vlist row's baseline for what hangs below it. */
const ROW_DEPTH_EM = 1;

const ROW = { flexDirection: "row", alignItems: "baseline" } as const;

const textStyle = (inherited: Inherited): TextStyle => ({
  fontFamily: inherited.fontFamily,
  fontSize: inherited.em,
  fontWeight: inherited.bold ? "700" : "400",
  fontStyle: inherited.italic ? "italic" : "normal",
  color: inherited.color,
});

const inherit = (inherited: Inherited, styles: KatexStyles): Inherited => ({
  em: styles.fontSizeEm ? inherited.em * styles.fontSizeEm : inherited.em,
  fontFamily: styles.fontFamily ?? inherited.fontFamily,
  bold: styles.bold ?? inherited.bold,
  italic: styles.italic ?? inherited.italic,
  color: styles.color ?? inherited.color,
});

const Nodes = (props: { nodes: KatexNode[]; inherited: Inherited }) =>
  props.nodes.map((node, index) => (
    <Node key={index} node={node} inherited={props.inherited} />
  ));

const Span = (props: { node: KatexSpan; inherited: Inherited }) => {
  const { styles } = props.node;
  const inherited = inherit(props.inherited, styles);
  const { em } = inherited;

  const content =
    props.node.text !== null ? (
      <Text allowFontScaling={false} style={textStyle(inherited)}>
        {props.node.text}
      </Text>
    ) : (
      <Nodes nodes={props.node.nodes ?? []} inherited={inherited} />
    );

  return (
    <View
      style={[
        ROW,
        styles.widthEm !== undefined && { width: styles.widthEm * em },
        styles.heightEm !== undefined && { height: styles.heightEm * em },
        styles.marginLeftEm !== undefined && {
          marginLeft: styles.marginLeftEm * em,
        },
        styles.marginRightEm !== undefined && {
          marginRight: styles.marginRightEm * em,
        },
        // Moved without taking room, as `position: relative` does.
        styles.topEm !== undefined && {
          transform: [{ translateY: styles.topEm * em }],
        },
      ]}
    >
      {content}
    </View>
  );
};

/**
 * An empty view whose bottom edge is the baseline: `above` of it over the
 * baseline, and `below` as a margin, which a row counts into its depth.
 */
const Strut = (props: { above: number; below: number }) => (
  <View
    style={{
      width: 0,
      height: Math.max(0, props.above),
      marginBottom: Math.max(0, props.below),
    }}
  />
);

const Node = (props: { node: KatexNode; inherited: Inherited }) => {
  const { node, inherited } = props;
  const { em } = inherited;
  switch (node.kind) {
    case "span":
      return <Span node={node} inherited={inherited} />;
    case "strut": {
      const below = -(node.verticalAlignEm ?? 0);
      return <Strut above={(node.heightEm - below) * em} below={below * em} />;
    }
    case "negativeMargin":
      return (
        <View style={[ROW, { marginLeft: node.leftOffsetEm * em }]}>
          <Nodes nodes={node.nodes} inherited={inherited} />
        </View>
      );
    case "vlist":
      // The strut comes first, so that the list's baseline is its own; then
      // the rows, each hung from that baseline. A row's strut is taller than
      // anything in it, which puts the row's baseline exactly that far below
      // the row's top.
      return (
        <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
          <Strut above={node.heightEm * em} below={node.depthEm * em} />
          <View
            style={{
              alignItems: "flex-start",
              marginBottom: node.depthEm * em,
            }}
          >
            {node.rows.map((row, index) => {
              // Tall enough for the strut and for what hangs below the
              // row's baseline, and taking no room: the margin gives back
              // what the height took, so every row starts at the baseline.
              const height = (row.strutHeightEm + ROW_DEPTH_EM) * em;
              return (
                <View
                  key={index}
                  style={[
                    ROW,
                    {
                      height,
                      marginBottom: -height,
                      top: (row.baselineOffsetEm - row.strutHeightEm) * em,
                    },
                  ]}
                >
                  <Strut above={row.strutHeightEm * em} below={0} />
                  <Span node={row.node} inherited={inherited} />
                </View>
              );
            })}
          </View>
        </View>
      );
  }
};

type Props = {
  nodes: KatexNode[];
  /** The font size of the text around the formula. */
  fontSize: number;
  color: string;
};

const rootInherited = (props: Props): Inherited => ({
  em: props.fontSize * SCALE,
  fontFamily: "KaTeX_Main",
  bold: false,
  italic: false,
  color: props.color,
});

/** A formula in the flow of a paragraph, sitting on the text's baseline. */
export const InlineMath = (props: Props) => {
  const inherited = rootInherited(props);
  const { depthEm } = katexExtent(props.nodes);
  return (
    // Inside text a view stands on the baseline, so the part of the formula
    // that hangs below is pushed down by hand.
    <View
      style={[ROW, { transform: [{ translateY: depthEm * inherited.em }] }]}
    >
      <Nodes nodes={props.nodes} inherited={inherited} />
    </View>
  );
};

/** A formula on lines of its own, centered; scrolls sideways if too wide. */
export const BlockMath = (props: Props) => (
  <ScrollView
    horizontal
    showsHorizontalScrollIndicator={false}
    contentContainerStyle={{
      flexGrow: 1,
      justifyContent: "center",
      paddingVertical: 4,
    }}
  >
    <View style={ROW}>
      <Nodes nodes={props.nodes} inherited={rootInherited(props)} />
    </View>
  </ScrollView>
);
