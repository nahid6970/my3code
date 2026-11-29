import { useGT } from "gt-react";
import { HammerIcon, ImagePlusIcon } from "lucide-react";

import { Button } from "../ui/button";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSub,
  MenuSubPopup,
  MenuSubTrigger,
  MenuTrigger,
} from "../ui/menu";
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
        <MenuSub>
          <MenuSubTrigger>
            <ImagePlusIcon />{gt("Insert blank image")}
          </MenuSubTrigger>
          <MenuSubPopup>
            <MenuItem onClick={() => onInsertBlankImage("white")}>
              <span aria-hidden="true" className="size-3.5 rounded-sm border border-border bg-white" />
              {gt("Blank white image")}
            </MenuItem>
            <MenuItem onClick={() => onInsertBlankImage("black")}>
              <span aria-hidden="true" className="size-3.5 rounded-sm border border-border bg-black" />
              {gt("Blank black image")}
            </MenuItem>
          </MenuSubPopup>
        </MenuSub>
      </MenuPopup>
    </Menu>
  );
}
