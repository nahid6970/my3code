import { useGT } from "gt-react";
import { HammerIcon, SquareIcon } from "lucide-react";

import { Button } from "../ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { useComposerMenuProps } from "./composerEventScope";

export function ComposerToolsButton({
  onInsertBlankImage,
}: {
  readonly onInsertBlankImage: (color: "white" | "black") => void;
}) {
  const gt = useGT();
  const floatingLayerProps = useComposerMenuProps();
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={gt("Composer tools")}
            title={gt("Composer tools")}
          />
        }
      >
        <HammerIcon aria-hidden="true" />
      </MenuTrigger>
      <MenuPopup align="start" side="top" {...floatingLayerProps}>
        <MenuItem onClick={() => onInsertBlankImage("white")}>
          <SquareIcon />{gt("Blank white image")}
        </MenuItem>
        <MenuItem onClick={() => onInsertBlankImage("black")}>
          <SquareIcon className="fill-current" />{gt("Blank black image")}
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
