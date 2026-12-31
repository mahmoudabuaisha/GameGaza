"""يجلب صورة Sentinel-2 لقطاع غزة (يوم صافٍ) من أرشيف Copernicus المفتوح. يحتاج: pip install rasterio pillow
التشغيل: python3 tools/fetch-sat.py gaza.png   ثم tools/photos.py"""
import rasterio, numpy as np, sys
import rasterio.transform
from rasterio.vrt import WarpedVRT
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
from PIL import Image
U='/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/36/'
A=U+'R/XV/2026/11/S2C_36RXV_20261110_0_L2A/TCI.tif'; B=U+'S/XA/2026/11/S2C_36SXA_20261110_0_L2A/TCI.tif'
b=(34.15,31.18,34.62,31.64); out=None
for u in (A,B):
  with rasterio.open(u) as s, WarpedVRT(s,crs="EPSG:4326",resampling=Resampling.bilinear,transform=rasterio.transform.from_bounds(*b,2094,2400),width=2094,height=2400) as v:
    d=v.read().transpose(1,2,0)
    out=d if out is None else np.where(out.max(2,keepdims=True)>0,out,d)
Image.fromarray(out.astype('uint8')).save(sys.argv[1]); print(out.shape)
