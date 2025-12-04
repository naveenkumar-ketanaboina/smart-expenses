from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from . import views

urlpatterns = [
    # Auth
    path("auth/register/", views.RegisterAPIView.as_view(), name="register"),
    path("auth/login/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("auth/me/", views.MeAPIView.as_view(), name="me"),

    # Groups
    path("groups/", views.GroupListCreateAPIView.as_view(), name="group_list"),
    path("groups/<int:pk>/", views.GroupDetailAPIView.as_view(), name="group_detail"),
    path("groups/<int:pk>/expenses/", views.AddExpenseAPIView.as_view(), name="add_expense"),
    path("groups/<int:pk>/members/", views.AddGroupMemberAPIView.as_view(), name="add_group_member"),

    # Settlements
    path("groups/<int:pk>/settlements/", views.GroupSettlementAPIView.as_view(), name="group_settlement"),
    path("groups/<int:pk>/settlements/auto/", views.GroupAutoSettleAPIView.as_view(), name="group_auto_settlement"),

    # Reminders
    path("groups/<int:pk>/reminders/", views.GroupReminderAPIView.as_view(), name="group_reminder"),

    # Notifications
    path("notifications/", views.NotificationListAPIView.as_view(), name="notifications"),
    path("notifications/mark-read/", views.NotificationMarkAllReadAPIView.as_view(), name="notifications_mark_read"),

    # Analytics
    path("groups/<int:pk>/analytics/", views.GroupAnalyticsAPIView.as_view(), name="group_analytics"),

    path("groups/<int:pk>/report/", views.GroupCSVReportAPIView.as_view(), name="group_report"),

]
