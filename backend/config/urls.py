from django.contrib import admin
from django.http import HttpResponse
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("_health/", lambda request: HttpResponse("ok")),
    path("v1/", include("app.user.v1.urls")),
    path("v1/", include("app.agent.v1.urls")),
]
