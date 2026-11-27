import { Image } from "expo-image";
import { memo } from "react";
import { Linking, ScrollView, Text, View } from "react-native";

import {
  useContentTheme,
  type ContentTheme,
} from "@/features/content/components/content-theme";
import type { BlockNode, InlineNode } from "@/features/content/model/nodes";

/** What an image is drawn inside, whatever its own size. */
const IMAGE_MAX_WIDTH = 260;
const IMAGE_MAX_HEIGHT = 200;
const EMOJI_IMAGE_SIZE = 20;

export type ContentContext = {
  /** Makes a path from the server absolute. */
  resolveUrl: (url: string) => string;
  /** Headers that let the realm's own files through. */
  imageHeaders: Record<string, string>;
  realmUrl: string;
};

type Props = { nodes: BlockNode[]; context: ContentContext };

/** A message's content, drawn from its parsed tree. */
export const MessageContent = memo(function MessageContent(props: Props) {
  const theme = useContentTheme();
  return (
    <View style={{ gap: theme.paragraphGap }}>
      {props.nodes.map((node, index) => (
        <Block key={index} node={node} theme={theme} context={props.context} />
      ))}
    </View>
  );
});

type BlockProps = {
  node: BlockNode;
  theme: ContentTheme;
  context: ContentContext;
};

const Block = ({ node, theme, context }: BlockProps) => {
  switch (node.kind) {
    case "paragraph":
      return (
        <Text style={theme.text}>
          {renderInlines(node.children, theme, context)}
        </Text>
      );
    case "heading":
      return (
        <Text style={theme.heading[node.level - 1] ?? theme.text}>
          {renderInlines(node.children, theme, context)}
        </Text>
      );
    case "list":
      return (
        <View style={{ gap: 2 }}>
          {node.items.map((item, index) => (
            <View key={index} style={{ flexDirection: "row" }}>
              <Text style={theme.bullet}>
                {node.ordered ? `${node.start + index}.` : "•"}
              </Text>
              <View style={{ flex: 1, gap: theme.paragraphGap }}>
                {item.map((child, childIndex) => (
                  <Block
                    key={childIndex}
                    node={child}
                    theme={theme}
                    context={context}
                  />
                ))}
              </View>
            </View>
          ))}
        </View>
      );
    case "quote":
      return (
        <View style={[theme.quote, { gap: theme.paragraphGap }]}>
          {node.children.map((child, index) => (
            <Block key={index} node={child} theme={theme} context={context} />
          ))}
        </View>
      );
    case "codeBlock":
      return (
        <ScrollView
          horizontal
          style={theme.codeBlock}
          showsHorizontalScrollIndicator={false}
        >
          <Text style={theme.codeText}>
            {node.spans.map((span, index) =>
              span.token && theme.codeToken[span.token] ? (
                <Text key={index} style={theme.codeToken[span.token]}>
                  {span.text}
                </Text>
              ) : (
                span.text
              ),
            )}
          </Text>
        </ScrollView>
      );
    case "image": {
      // Sized before it loads, so the row never changes height under the list.
      const ratio =
        node.width && node.height ? node.width / node.height : 4 / 3;
      const width = Math.min(IMAGE_MAX_WIDTH, IMAGE_MAX_HEIGHT * ratio);
      const uri = context.resolveUrl(node.src);
      return (
        <Image
          source={{
            uri,
            headers: uri.startsWith(context.realmUrl)
              ? context.imageHeaders
              : undefined,
          }}
          contentFit="cover"
          style={{
            width,
            height: width / ratio,
            borderRadius: 8,
            backgroundColor: theme.imagePlaceholder,
          }}
        />
      );
    }
    case "rule":
      return <View style={theme.rule} />;
    case "table":
      return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View
            style={{
              borderWidth: 1,
              borderColor: theme.tableBorder,
              borderRadius: 6,
            }}
          >
            {node.rows.map((row, rowIndex) => (
              <View
                key={rowIndex}
                style={{
                  flexDirection: "row",
                  borderTopWidth: rowIndex === 0 ? 0 : 1,
                  borderColor: theme.tableBorder,
                }}
              >
                {row.cells.map((cell, cellIndex) => (
                  <View key={cellIndex} style={theme.tableCell}>
                    <Text style={[theme.text, row.header && theme.strong]}>
                      {renderInlines(cell, theme, context)}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      );
    case "unimplementedBlock":
      return <Text style={theme.muted}>{node.text}</Text>;
  }
};

const renderInlines = (
  nodes: InlineNode[],
  theme: ContentTheme,
  context: ContentContext,
): React.ReactNode[] =>
  nodes.map((node, index) => renderInline(node, index, theme, context));

const renderInline = (
  node: InlineNode,
  key: number,
  theme: ContentTheme,
  context: ContentContext,
): React.ReactNode => {
  switch (node.kind) {
    case "text":
      return node.text;
    case "lineBreak":
      return "\n";
    case "strong":
      return (
        <Text key={key} style={theme.strong}>
          {renderInlines(node.children, theme, context)}
        </Text>
      );
    case "emphasis":
      return (
        <Text key={key} style={theme.emphasis}>
          {renderInlines(node.children, theme, context)}
        </Text>
      );
    case "deleted":
      return (
        <Text key={key} style={theme.deleted}>
          {renderInlines(node.children, theme, context)}
        </Text>
      );
    case "inlineCode":
      return (
        <Text key={key} style={theme.inlineCode}>
          {node.text}
        </Text>
      );
    case "link":
      return (
        <Text
          key={key}
          style={theme.link}
          onPress={() => Linking.openURL(context.resolveUrl(node.href))}
        >
          {renderInlines(node.children, theme, context)}
        </Text>
      );
    case "mention":
      return (
        <Text key={key} style={theme.mention}>
          {node.text}
        </Text>
      );
    case "unicodeEmoji":
      return node.emoji;
    case "imageEmoji":
      return (
        <Image
          key={key}
          source={{
            uri: context.resolveUrl(node.src),
            headers: context.imageHeaders,
          }}
          style={{ width: EMOJI_IMAGE_SIZE, height: EMOJI_IMAGE_SIZE }}
        />
      );
    case "unimplementedInline":
      return node.text;
  }
};
