import { Children, Fragment, isValidElement, type ReactNode } from "react";
import { View } from "react-native";

import { _Text } from "@/components/ui/text";

const flattenRows = (children: ReactNode): ReactNode[] =>
  Children.toArray(children).flatMap((child) =>
    isValidElement(child) && child.type === Fragment
      ? flattenRows((child.props as { children?: ReactNode }).children)
      : [child],
  );

/**
 * Rows on one white card under a small title, with a hairline between them:
 * how Kloki GO draws a page of settings.
 */
export const ListGroup = (props: { title?: string; children: ReactNode }) => (
  <View className="gap-2">
    {props.title ? (
      <_Text
        className="px-1.5 text-xs font-bold uppercase tracking-widest text-muted-foreground"
        numberOfLines={1}
      >
        {props.title}
      </_Text>
    ) : null}
    <View className="overflow-hidden rounded-[22px] bg-card shadow-1">
      {flattenRows(props.children).map((row, index) => (
        <Fragment key={index}>
          {index > 0 ? <View className="h-px bg-border/50" /> : null}
          {row}
        </Fragment>
      ))}
    </View>
  </View>
);
