"""rconweb URL Configuration

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/3.0/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""

import os

from django.contrib import admin
from django.urls import include, path, re_path

from api.frontend import (
    serve_frontend,
    serve_frontend_static,
    serve_public_frontend,
    serve_public_frontend_static,
)

if not os.getenv("HLL_MAINTENANCE_CONTAINER") and not os.getenv(
    "HLL_WH_SERVICE_CONTAINER"
):
    urlpatterns = [
        path("admin/", admin.site.urls),
        path("accounts/", include("django.contrib.auth.urls")),
        path("api/", include("api.urls")),
        path("api/logs/", include("directory.urls")),
        # Public frontend (served on /public/ prefix)
        re_path(r"^public/(?P<path>assets/.+)$", serve_public_frontend_static, name="public_frontend_static"),
        path("public/", serve_public_frontend, name="public_frontend"),
        re_path(r"^public/.+$", serve_public_frontend, name="public_frontend_catchall"),
        # Frontend static files (assets, icons, maps, images, etc.)
        re_path(r"^(?P<path>assets/.+)$", serve_frontend_static, name="frontend_static"),
        re_path(r"^(?P<path>icons/.+)$", serve_frontend_static, name="frontend_icons"),
        re_path(r"^(?P<path>maps/.+)$", serve_frontend_static, name="frontend_maps"),
        re_path(r"^(?P<path>tac-maps/.+)$", serve_frontend_static, name="frontend_tacmaps"),
        re_path(r"^(?P<path>favicon\.png)$", serve_frontend_static, name="frontend_favicon"),
        re_path(r"^(?P<path>manifest\.json)$", serve_frontend_static, name="frontend_manifest"),
        re_path(r"^(?P<path>robots\.txt)$", serve_frontend_static, name="frontend_robots"),
        re_path(r"^(?P<path>hll[^/]*\.(jpg|webp|png))$", serve_frontend_static, name="frontend_images"),
        # Catch-all: serve the React SPA for all other routes
        # This MUST be the last pattern
        re_path(r"^(?!api/|admin/|accounts/|djangostatic/).*$", serve_frontend, name="frontend_catchall"),
    ]
else:
    urlpatterns = []
