import { TbCheck } from "react-icons/tb";

import { tilesText } from "../../data/townData";
import { pressedTone, townStyles } from "../../utils/styles";

import { AddPictureButton } from "./AddPicture";
import AssetDetails, { DeleteButton, LayerPicker, MovePads } from "./AssetDetails";
import AssetList from "./AssetList";
import BuilderTabs from "./BuilderTabs";
import DesignToggle from "./DesignToggle";
import LayerIcon from "./LayerIcon";
import { LayerRows } from "./LayersBoard";
import MapSettings from "./MapSettings";
import MarkedItems, { MarkButton, MarkTools } from "./MarkedItems";
import PlacingTools, { FlipAndSnap } from "./PlacingTools";

import type { Theme } from "../../engine/contract/bundle";
import type { Builder } from "../../hooks/useBuilder";

const { pill, choice } = townStyles;
const picture = "grid shrink-0 place-items-center rounded-xl border-2 border-diwa-dark-blue bg-diwa-cyan/10";
const strip =
  "flex items-center gap-2.5 max-md:min-h-12 max-md:gap-2 max-md:overflow-x-auto max-md:px-3.5 max-md:pb-1 max-md:scrollbar-none";
const views = [
  { label: "Move", value: true },
  { label: "Details", value: false }
];

function EditView({ builder }: { builder: Builder }) {
  const { asset, assetId, object, spot, cancel, moving, setMoving, setCopyLayer } = builder;

  if (!asset) return null;

  return (
    <div className="max-md:px-3.5">
      <div className="flex items-center gap-3 max-md:gap-2.5">
        <span className={`${picture} size-13 md:hidden`}>
          <img src={asset.src} alt="" className="size-9 object-contain" />
        </span>
        <div className="min-w-0 flex-1 items-baseline gap-3 md:flex">
          <h2 className="truncate font-helvetica text-lg font-bold md:text-xl">{asset.name}</h2>
          <p className="text-sm text-diwa-dark-blue/75 max-md:text-xs">
            <span className="max-md:hidden">{tilesText(asset)}, </span>
            <span className="max-md:inline-block max-md:first-letter:uppercase">{spot}</span>
          </p>
        </div>
        <span className="flex gap-3 max-md:hidden">
          <FlipAndSnap builder={builder} />
        </span>
        <DeleteButton builder={builder} />
        <button type="button" onClick={cancel} aria-label="Done" className={`${pill} bg-diwa-orange`}>
          <TbCheck size={20} />
          <span className="max-md:hidden">DONE</span>
        </button>
      </div>
      {object && (
        <div className="mt-2 flex items-center gap-2 md:hidden">
          {views.map(({ label, value }) => (
            <button
              key={label}
              type="button"
              aria-pressed={moving === value}
              onClick={() => setMoving(value)}
              className={`${choice} h-9.5 flex-1 rounded-full ${pressedTone}`}
            >
              {label}
            </button>
          ))}
          <FlipAndSnap builder={builder} />
        </div>
      )}
      <div className="mt-2.5 flex items-start gap-6 max-md:mt-2">
        <span className={`${picture} size-30 max-lg:hidden`}>
          <img src={asset.src} alt="" className="size-26 object-contain" />
        </span>
        <div
          key={assetId}
          className={`grid flex-1 grid-cols-3 gap-x-4.5 gap-y-2 text-sm max-md:grid-cols-2 max-md:gap-x-3 max-md:gap-y-1 ${object && moving ? "max-md:hidden" : ""}`}
        >
          <AssetDetails builder={builder} />
        </div>
        {object && (
          <div className={`max-md:w-full ${moving ? "" : "max-md:hidden"}`}>
            <div className="flex gap-5.5 max-md:justify-between">
              <MovePads builder={builder} />
            </div>
            <div className="mt-2.5 flex items-center gap-3 text-sm md:hidden">
              This copy is on
              <div className="flex-1">
                <LayerPicker label="This copy is on" value={object.layer} onPick={setCopyLayer} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function BuilderTray({ builder, theme }: { builder: Builder; theme: Theme }) {
  const { layer, tool, armed, asset, tab, marked } = builder;
  const title = marked ? "Select items" : armed ? `${layer === 1 ? "Painting" : "Placing"} ${armed.name}` : `Add to Layer ${layer}`;
  const placing = tool && layer > 1;

  return (
    <section
      aria-label="Add and edit"
      className={`absolute inset-x-0 bottom-0 z-25 flex h-71 flex-col drop-shadow-[0_-5px_0_var(--color-diwa-dark-blue)] minimal:drop-shadow-[0_-1px_3px_rgb(0_55_123/0.18)] ${asset ? "max-md:h-88" : "max-md:h-75"}`}
    >
      <div
        aria-hidden="true"
        className="torn h-7 bg-white minimal:flex minimal:h-5 minimal:justify-center minimal:rounded-t-3xl minimal:pt-2.5"
      >
        <span className="hidden h-1 w-10 rounded-full bg-diwa-light-gray minimal:block" />
      </div>
      <div className="relative -mt-px min-h-0 flex-1 bg-white md:px-7.5">
        {asset ? (
          <EditView builder={builder} />
        ) : (
          <>
            <div className="mx-3.5 mb-2 flex items-end border-b-2 border-diwa-dark-blue/20 md:hidden minimal:border-b minimal:border-diwa-dark-blue/10">
              {marked ? (
                <MarkTools builder={builder} />
              ) : tool ? (
                <PlacingTools builder={builder} view="title" />
              ) : (
                <>
                  <BuilderTabs builder={builder} className="flex-1" />
                  <span className="mb-1.5 flex gap-2">
                    <MarkButton builder={builder} />
                    <AddPictureButton builder={builder} className="px-2.5!" />
                  </span>
                </>
              )}
            </div>
            <div className={tab === "add" ? "" : "max-md:hidden"}>
              <div className={`${strip} ${placing ? "" : "max-md:hidden"}`}>
                <h2 className="mr-2 flex flex-1 items-center gap-2.5 font-helvetica text-xl font-bold whitespace-nowrap max-md:hidden">
                  <LayerIcon level={layer} />
                  {title}
                </h2>
                {tool ? (
                  <PlacingTools builder={builder} />
                ) : (
                  <span className="flex gap-3 max-md:hidden">
                    {marked ? (
                      <MarkTools builder={builder} />
                    ) : (
                      <>
                        <DesignToggle builder={builder} className="flex" />
                        <MarkButton builder={builder} />
                        <AddPictureButton builder={builder} className="" />
                      </>
                    )}
                  </span>
                )}
              </div>
              {marked ? (
                <MarkedItems
                  builder={builder}
                  theme={theme}
                  cardStyle="scrollbar-chunky mt-3 flex gap-2.5 overflow-x-auto px-0.5 pb-2 max-md:mt-1.5 max-md:px-3.5"
                />
              ) : (
                <AssetList
                  builder={builder}
                  theme={theme}
                  filterStyle={`${strip} md:mt-1.5 ${placing ? "max-md:hidden" : ""}`}
                  cardStyle="scrollbar-chunky mt-1.5 flex gap-2.5 overflow-x-auto px-0.5 pb-2 max-md:px-3.5"
                />
              )}
            </div>
            {tab === "map" && (
              <div className="flex max-h-60 flex-col gap-2.5 overflow-y-auto px-3.5 pt-1 pb-3 md:hidden">
                <LayerRows builder={builder} />
                <MapSettings builder={builder} />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}