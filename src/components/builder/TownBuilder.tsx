import { TbHammer } from "react-icons/tb";

import { catalogOf } from "../../data/townData";
import { assetOf } from "../../engine/grid/catalog";
import useCamera from "../../engine/input/useCamera";
import TownMap from "../../engine/renderer/TownMap";
import useBuilder from "../../hooks/useBuilder";
import useWide from "../../hooks/useWide";
import { useSettings } from "../../settings/performance";

import type { Asset, Theme, Town } from "../../engine/contract/bundle";
import type { Piece } from "../../engine/grid/joining";

import ConfirmModal from "../ui/ConfirmModal";
import AddPicture from "./AddPicture";
import AddPictures from "./AddPictures";
import BuilderHeader from "./BuilderHeader";
import BuilderPanel from "./BuilderPanel";
import BuilderTray from "./BuilderTray";
import JoinSettings from "./JoinSettings";
import LayersBoard, { LayerStack } from "./LayersBoard";
import LayersGuide from "./LayersGuide";
import MapArrows from "../town/MapArrows";
import MapZoom from "../town/MapZoom";
import SpeedDisplay from "../town/SpeedDisplay";

const page =
  "grid-paper fixed inset-0 z-60 overflow-hidden bg-diwa-blue font-franklin text-diwa-dark-blue [--grid-color:rgb(255_255_255/0.14)] minimal:[--grid-color:rgb(255_255_255/0.32)]";
const mapPlace =
  "inset-x-0 top-16.5 text-white [--map-width:215cqw] md:top-27.5 md:right-4 md:bottom-69 md:left-79.5 md:[--map-width:98cqw] xl:top-21 minimal:md:top-20 minimal:md:right-100 minimal:md:bottom-4 minimal:md:left-4";
const speedPlace = "top-20 right-6.5 max-md:top-35 max-md:right-auto max-md:left-3.5 minimal:md:right-104";
const arrowsPlace =
  "top-36 right-21 left-3.5 z-21 md:top-43 md:right-7 md:bottom-90 md:left-84 lg:bottom-75.5 xl:top-24 minimal:md:top-36 minimal:md:right-104 minimal:md:bottom-20 minimal:md:left-6 minimal:lg:bottom-6 minimal:xl:top-24";
const arrowsBelowSpeed = "[@media(min-height:48rem)]:max-md:top-68 md:max-xl:top-60 minimal:md:max-xl:top-60";
const zoomPlace =
  "right-7 bottom-75.5 z-21 max-md:right-auto max-md:left-3.5 minimal:md:right-auto minimal:md:bottom-6 minimal:md:left-6";
const badge =
  "pointer-events-none absolute right-3.5 z-21 hidden h-9 items-center gap-2 rounded-lg border border-white/60 bg-diwa-dark-blue/60 px-3 font-helvetica text-xs font-bold tracking-widest text-white minimal:flex md:right-104 md:bottom-7";

interface TownBuilderProps {
  town: Town;
  theme: Theme;
  onSave: (town: Town) => void;
  onClose: () => void;
}

export default function TownBuilder({ town: savedTown, theme, onSave, onClose }: TownBuilderProps) {
  const builder = useBuilder({ town: savedTown, theme, onSave, onClose });
  const catalog = catalogOf(theme);
  const camera = useCamera();
  const wide = useWide();
  const { arrows, speed } = useSettings();
  const {
    town,
    layer,
    tool,
    select,
    run,
    asset,
    assetId,
    guiding,
    setGuiding,
    files,
    setFiles,
    marked,
    joining,
    setJoining,
    question,
    setQuestion
  } = builder;
  const inPanel = wide && theme === "minimalist";
  const unscaled = assetId && joining ? assetOf(catalog, assetId, { [assetId]: { ...town.custom?.[assetId], scale: 1 } }) : null;

  const move = (id: string, to: Partial<Piece>) => {
    select(id);
    run({ type: "move", id, to });
  };
  const saveJoining = (patch: Partial<Asset>) => {
    if (assetId && run({ type: "setPicture", code: assetId, patch })) setJoining(false);
  };
  const answer = () => {
    question?.onConfirm();
    setQuestion(null);
  };

  return (
    <div role="dialog" aria-label="Edit Town" className={page}>
      <TownMap
        town={town}
        catalog={catalog}
        theme={theme}
        camera={camera}
        layer={layer}
        hidden={builder.hidden}
        armed={Boolean(tool)}
        selected={builder.selected}
        marked={marked ?? undefined}
        ghost={builder.ghost}
        showGrid={builder.grid}
        snap={builder.snap}
        onObject={select}
        onTile={builder.handleTile}
        onJoin={builder.handleJoin}
        onMove={marked ? undefined : move}
        onBlocked={builder.setBlocked}
        onCancel={builder.cancel}
        className={`${mapPlace} ${asset ? "bottom-84" : "bottom-71"}`}
      />
      {speed && <SpeedDisplay camera={camera} town={town} className={speedPlace} />}
      <BuilderHeader builder={builder} />
      {!wide && <LayerStack builder={builder} />}
      {wide && !inPanel && <LayersBoard builder={builder} />}
      {arrows && (
        <MapArrows
          camera={camera}
          town={town}
          className={`${arrowsPlace} ${asset ? "bottom-105" : "bottom-92"} ${speed ? arrowsBelowSpeed : ""}`}
        />
      )}
      <MapZoom camera={camera} className={`${zoomPlace} ${asset ? "max-md:bottom-91" : "max-md:bottom-78"}`} />
      <p className={`${badge} ${asset ? "max-md:bottom-92" : "max-md:bottom-79"}`}>
        <TbHammer size={16} />
        BUILD MODE
      </p>
      {inPanel ? <BuilderPanel builder={builder} theme={theme} /> : <BuilderTray builder={builder} theme={theme} />}
      {guiding && <LayersGuide town={town} theme={theme} onClose={() => setGuiding(false)} />}
      {files.length === 1 && (
        <AddPicture
          key={`${files[0].name}${files[0].lastModified}${files[0].size}`}
          file={files[0]}
          layer={layer}
          theme={theme}
          onChoose={setFiles}
          onAdd={(asset) => builder.addAssets([asset])}
          onClose={() => setFiles([])}
        />
      )}
      {files.length > 1 && (
        <AddPictures
          key={files.map(({ name, size }) => `${name}${size}`).join()}
          files={files}
          layer={layer}
          onAdd={builder.addAssets}
          onClose={() => setFiles([])}
        />
      )}
      {unscaled && (
        <JoinSettings
          key={assetId}
          picture={unscaled}
          theme={theme}
          problem={builder.warning}
          onSave={saveJoining}
          onClose={() => setJoining(false)}
        />
      )}
      <ConfirmModal
        open={Boolean(question)}
        message={question?.message ?? ""}
        description={question?.description ?? ""}
        confirmText={question?.confirmText}
        cancelText={question?.cancelText ?? "KEEP IT"}
        onConfirm={answer}
        onCancel={() => setQuestion(null)}
      />
    </div>
  )
}