import { Image } from "expo-image";
import { ChevronDown, ChevronRight } from "lucide-react-native";
import { memo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { BlockMath, InlineMath } from "@/features/content/components/katex";
import {
  EmbedVideo,
  ImageList,
  InlineImage,
  sourceFor,
  VideoPreview,
  WebsitePreview,
  type MediaContext,
} from "@/features/content/components/media";
import {
  useContentTheme,
  type ContentTheme,
} from "@/features/content/components/content-theme";
import type { BlockNode, InlineNode } from "@/features/content/model/nodes";

const EMOJI_IMAGE_SIZE = 20;

export type ContentContext = MediaContext & {
  selfUserId: number;
  /** A moment (ISO, UTC) in the reader's time zone and language. */
  formatDateTime: (iso: string) => string;
  /** What a spoiler without a header of its own is called. */
  spoilerLabel: string;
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
    case "spoiler":
      return <Spoiler node={node} theme={theme} context={context} />;
    case "mathBlock":
      if (node.katex) {
        return (
          <BlockMath
            nodes={node.katex}
            fontSize={theme.text.fontSize ?? 16}
            color={String(theme.text.color)}
          />
        );
      }
      // Something in it this app can't draw: its source, as code.
      return (
        <ScrollView
          horizontal
          style={theme.codeBlock}
          showsHorizontalScrollIndicator={false}
        >
          <Text style={theme.codeText}>{node.tex}</Text>
        </ScrollView>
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
    case "imageList":
      return <ImageList node={node} theme={theme} context={context} />;
    case "video":
      return <VideoPreview node={node} theme={theme} context={context} />;
    case "embedVideo":
      return <EmbedVideo node={node} theme={theme} context={context} />;
    case "websitePreview":
      return <WebsitePreview node={node} theme={theme} context={context} />;
    case "rule":
      return <View style={theme.rule} />;
    case "table": {
      // Laid out by column, so that each column is as wide as its widest
      // cell. Rows line up because a cell is one line: the table scrolls
      // sideways instead of wrapping.
      const columnCount = Math.max(
        0,
        ...node.rows.map((row) => row.cells.length),
      );
      return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View
            style={{
              flexDirection: "row",
              borderWidth: 1,
              borderColor: theme.tableBorder,
              borderRadius: 6,
            }}
          >
            {Array.from({ length: columnCount }, (_, column) => (
              <View key={column}>
                {node.rows.map((row, rowIndex) => {
                  const cell = row.cells[column];
                  return (
                    <View
                      key={rowIndex}
                      style={[
                        theme.tableCell,
                        {
                          borderTopWidth: rowIndex === 0 ? 0 : 1,
                          borderColor: theme.tableBorder,
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        style={[
                          theme.text,
                          row.header && theme.strong,
                          cell?.align && { textAlign: cell.align },
                        ]}
                      >
                        {cell
                          ? renderInlines(cell.children, theme, context)
                          : null}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>
      );
    }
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
          onPress={() => context.openLink(node.href)}
        >
          {renderInlines(node.children, theme, context)}
        </Text>
      );
    case "mention": {
      const reachesReader =
        node.target.kind === "wildcard" ||
        (node.target.kind === "user" &&
          node.target.userId === context.selfUserId);
      return (
        <Text
          key={key}
          style={reachesReader ? theme.mentionSelf : theme.mention}
        >
          {node.text}
        </Text>
      );
    }
    case "globalTime":
      return (
        <Text key={key} style={theme.time}>
          {context.formatDateTime(node.datetime)}
        </Text>
      );
    case "mathInline":
      if (node.katex) {
        return (
          <InlineMath
            key={key}
            nodes={node.katex}
            fontSize={theme.text.fontSize ?? 16}
            color={String(theme.text.color)}
          />
        );
      }
      return (
        <Text key={key} style={theme.inlineCode}>
          {node.tex}
        </Text>
      );
    case "unicodeEmoji":
      return node.emoji;
    case "inlineImage":
      return (
        <InlineImage
          key={key}
          image={node.image}
          theme={theme}
          context={context}
        />
      );
    case "imageEmoji":
      return (
        <Image
          key={key}
          source={sourceFor(node.src, context)}
          style={{ width: EMOJI_IMAGE_SIZE, height: EMOJI_IMAGE_SIZE }}
        />
      );
    case "unimplementedInline":
      return node.text;
  }
};

/**
 * Hidden content under a header; a tap on the header shows or hides it.
 * Closed whenever its message comes on screen anew.
 */
const Spoiler = ({
  node,
  theme,
  context,
}: {
  node: Extract<BlockNode, { kind: "spoiler" }>;
  theme: ContentTheme;
  context: ContentContext;
}) => {
  const [open, setOpen] = useState(false);
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <View
      style={{
        borderLeftWidth: 3,
        borderLeftColor: theme.spoilerBorder,
        paddingLeft: 10,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        style={theme.spoilerHeader}
      >
        <View style={{ flex: 1, gap: theme.paragraphGap }}>
          {node.header.length === 0 ? (
            <Text style={[theme.text, theme.strong]}>
              {context.spoilerLabel}
            </Text>
          ) : (
            node.header.map((child, index) => (
              <Block key={index} node={child} theme={theme} context={context} />
            ))
          )}
        </View>
        <Chevron size={18} color={theme.icon} />
      </Pressable>
      {open ? (
        <View style={{ gap: theme.paragraphGap, paddingBottom: 6 }}>
          {node.content.map((child, index) => (
            <Block key={index} node={child} theme={theme} context={context} />
          ))}
        </View>
      ) : null}
    </View>
  );
};
