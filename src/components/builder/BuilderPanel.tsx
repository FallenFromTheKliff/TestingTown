import { TbArrowLeft, TbCheck, TbDeviceFloppy, TbEye, TbEyeOff } from "react-icons/tb";

import { tilesText } from "../../data/townData";
import { LAYERS } from "../../engine/contract/bundle";
import { townStyles } from "../../utils/styles";

import { AddPictureButton } from "./AddPicture";
import AssetDetails, { DeleteButton, MovePads } from "./AssetDetails";
import AssetList from "./AssetList";
import BuilderTabs from "./BuilderTabs";
import DesignToggle from "./DesignToggle";
import LayerIcon from "./LayerIcon";
import MapSettings from "./MapSettings";
import MarkedItems, { MarkButton, MarkTools } from "./MarkedItems";
import PlacingTools, { FlipAndSnap } from "./PlacingTools";

import type { Theme } from "../../engine/contract/bundle";
import type { Builder } from "../../hooks/useBuilder";

const { pill, square } = townStyles;
const layerButton =
  "flex h-16 w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl bg-diwa-dark-blue/5 font-helvetica text-xs font-bold hover:bg-diwa-cyan/15 aria-pressed:bg-diwa-dark-blue aria-pressed:text-white";
const cards = "mt-3 grid min-h-0 flex-1 auto-rows-max grid-cols-3 gap-2 overflow-y-auto px-5 pb-4 *:w-auto *:min-w-0";
const eyeButton =
  "mt-0.5 flex h-8 cursor-pointer items-center gap-1 rounded-full px-2 text-xs text-diwa-dark-blue/70 hover:bg-diwa-cyan/10";

function EditView({ builder }: { builder: Builder }) {
  const { asset, assetId, object, spot, cancel } = builder;

  if (!asset) return null;

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <button
          type="button"
          onClick={cancel}
          className="flex min-h-9 cursor-pointer items-center gap-1.5 text-sm text-diwa-dark-blue/70 hover:text-diwa-dark-blue"
        >
          <TbArrowLeft size={16} />
          Back to adding
        </button>
        <div className="mt-2 flex items-center gap-3">
          <span className="grid size-16 shrink-0 place-items-center rounded-xl bg-diwa-dark-blue/5">
            <img src={asset.src} alt="" className="size-12 object-contain" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate font-helvetica text-xl font-bold">{asset.name}</h2>
            <p className="text-sm text-diwa-dark-blue/70">
              {tilesText(asset)}, {spot}
            </p>
          </div>
        </div>
        <div key={assetId} className="mt-4 flex flex-col gap-3 text-sm">
          <AssetDetails builder={builder} />
        </div>
        {object && (
          <>
            <div className="mt-4 flex gap-6">
              <MovePads builder={builder} />
            </div>
            <div className="mt-4 flex gap-2 *:flex-1">
              <FlipAndSnap builder={builder} />
            </div>
          </>
        )}
      </div>
      <div className="flex gap-2.5 border-t border-diwa-dark-blue/10 p-4 *:flex-1">
        <DeleteButton builder={builder} />
        <button type="button" onClick={cancel} className={`${pill} bg-diwa-dark-blue text-white`}>
          <TbCheck size={20} />
          DONE
        </button>
      </div>
    </>
  )
}

function LayerButtons({ builder }: { builder: Builder }) {
  const { layer, hidden, work, toggleLayer, setGuiding } = builder;

  return (
    <div className="px-5 pt-4">
      <div className="mb-2 flex items-center justify-between font-helvetica text-xs font-bold tracking-widest text-diwa-dark-blue/70">
        WORKING ON
        <button
          type="button"
          onClick={() => setGuiding(true)}
          aria-label="How layers work"
          className={`${square} rounded-full! font-helvetica font-bold md:size-7.5`}
        >
          ?
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {LAYERS.toReversed().map(({ level, name }) => (
          <div key={level} className="flex flex-col items-center">
            <button type="button" aria-pressed={layer === level} onClick={() => work(level)} className={layerButton}>
              <LayerIcon level={level} active={layer === level} className="w-7" />
              {level} {name}
            </button>
            <button
              type="button"
              onClick={() => toggleLayer(level)}
              aria-label={`${hidden[level] ? "Show" : "Hide"} layer ${level}`}
              className={eyeButton}
            >
              {hidden[level] ? <TbEyeOff size={15} /> : <TbEye size={15} />}
              {hidden[level] ? "Hidden" : "Shown"}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function BuilderPanel({ builder, theme }: { builder: Builder; theme: Theme }) {
  const { armed, tab, asset, status, save, leave, marked } = builder;

  return (
    <aside aria-label="Builder" className="absolute inset-y-0 right-0 z-30 flex w-96 flex-col bg-white">
      <div className="flex items-center gap-2 border-b border-diwa-dark-blue/10 px-4 py-4">
        <span role="status" className="flex flex-1 items-center gap-1.5 text-sm whitespace-nowrap text-diwa-dark-blue/70">
          <span aria-hidden="true" className={`size-2 rounded-full ${status === "Saved" ? "bg-diwa-green" : "bg-diwa-orange"}`} />
          {status}
        </span>
        <button type="button" onClick={save} className={`${pill} bg-diwa-dark-blue/5`}>
          <TbDeviceFloppy size={20} />
          SAVE
        </button>
        <button type="button" onClick={leave} className={`${pill} bg-diwa-orange`}>
          VIEW TOWN
        </button>
      </div>
      {asset ? (
        <EditView builder={builder} />
      ) : marked ? (
        <>
          <LayerButtons builder={builder} />
          <h2 className="mt-4 border-t border-diwa-dark-blue/10 px-5 pt-4 font-helvetica text-xl font-bold">Select items</h2>
          <MarkedItems builder={builder} theme={theme} cardStyle={cards} />
          <div className="flex border-t border-diwa-dark-blue/10 p-4">
            <MarkTools builder={builder} />
          </div>
        </>
      ) : (
        <>
          <LayerButtons builder={builder} />
          <BuilderTabs builder={builder} className="mt-2 border-b border-diwa-dark-blue/10 px-5" />
          {tab === "add" ? (
            <>
              <AssetList
                builder={builder}
                theme={theme}
                filterStyle="flex flex-wrap gap-2 px-5 pt-3"
                cardStyle={cards}
              />
              <div className="border-t border-diwa-dark-blue/10 p-4">
                {armed ? (
                  <PlacingTools builder={builder} view="box" />
                ) : (
                  <>
                    <DesignToggle builder={builder} className="mb-2.5 flex" />
                    <div className="flex gap-2.5 *:flex-1">
                      <MarkButton builder={builder} />
                      <AddPictureButton builder={builder} className="" />
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-5 py-4">
              <MapSettings builder={builder} headings />
            </div>
          )}
        </>
      )}
    </aside>
  )
}