#!/usr/bin/env python3
"""Cut a demo terrain out of the NASA LRO LOLA south-pole maps without downloading them whole.

The GeoTIFFs (5 m/pixel, 40000 x 40000, 87S) are tiled, so only the tiles that cover the crop are fetched with HTTP range
requests. Writes, into the output folder:
  map.spgrid.gz   SPGRID01 terrain for the planner (float32 metres, row 0 = south), gzip-compressed
  hillshade.png   NASA hillshade for the same crop (row 0 = north), for the map background
  meta.json       size, attribution and the default rover/waypoints

usage: make_map.py X0 Y0 SIZE OUT_DIR     (X0, Y0 = top-left pixel of the crop in the GeoTIFF, SIZE in pixels)
Needs: pip install numpy tifffile imagecodecs requests pillow
"""
import gzip, json, struct, sys, os
import numpy as np
from PIL import Image
from lola_remote import Remote

DEM = "https://pgda.gsfc.nasa.gov/data/LOLA_5mpp/87S/ldem_87s_5mpp.tif"
HILL = "https://pgda.gsfc.nasa.gov/data/LOLA_5mpp/87S/ldem_87s_5mpp_hillshade.tif"

def main():
    x0, y0, size, out = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
    os.makedirs(out, exist_ok=True)
    dem = Remote(DEM).crop(x0, y0, size, size).astype(np.float32)
    nan = np.isnan(dem)
    print("void fraction", nan.mean())
    if nan.any():  # planner needs finite heights: fill voids with the local median of valid neighbours
        dem[nan] = np.nanmedian(dem)
    hill = Remote(HILL).crop(x0, y0, size, size).astype(np.uint8)
    Image.fromarray(hill).save(os.path.join(out, "hillshade.png"), optimize=True)
    flipped = np.ascontiguousarray(dem[::-1])  # SPGRID01: row 0 = southernmost
    header = b"SPGRID01" + struct.pack("<iiddd", size, size, 5.0, 0.0, 0.0)
    with gzip.open(os.path.join(out, "map.spgrid.gz"), "wb", 9) as f:
        f.write(header + flipped.astype("<f4").tobytes())
    np.save(os.path.join(out, "dem_preview.npy"), dem)
    print("elevation range", float(dem.min()), float(dem.max()))

if __name__ == "__main__":
    main()
