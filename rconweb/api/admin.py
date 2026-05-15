# Register your models here.
import json
from django import forms
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.hashers import make_password
from django.contrib.auth.models import User
from django.utils.html import format_html

from rconweb.settings import SECRET_KEY

from .models import DjangoAPIKey, SocialAccount, SteamPlayer


# Define an inline admin descriptor for Employee model
# which acts a bit like a singleton
class SteamPlayerInline(admin.StackedInline):
    model = SteamPlayer
    can_delete = False
    verbose_name_plural = "steamid"


class DjangoAPIKeyAdminForm(forms.ModelForm):
    class Meta:
        model = DjangoAPIKey
        fields = "__all__"

    def clean_api_key(self):
        if len(self.cleaned_data["api_key"]) < 32:
            raise forms.ValidationError("Minimum API key length is 32 characters")

        if DjangoAPIKey.objects.filter(
            api_key=make_password(
                self.cleaned_data["api_key"], salt=SECRET_KEY.replace("$", "")
            )
        ).exists():
            raise forms.ValidationError("Duplicate API keys are not allowed")

        return self.cleaned_data["api_key"]


class DjangoAPIKeyInline(admin.StackedInline):
    model = DjangoAPIKey
    form = DjangoAPIKeyAdminForm
    can_delete = True
    verbose_name_plural = "API Keys"
    show_change_link = True
    extra = 0
    readonly_fields = ["date_created", "date_modified"]


class SocialAccountInline(admin.TabularInline):
    model = SocialAccount
    can_delete = True
    verbose_name_plural = "Social Accounts"
    extra = 0
    show_change_link = True
    readonly_fields = ["created_at", "updated_at", "last_login_at"]
    fields = (
        "provider",
        "social_uid",
        "nickname",
        "avatar_url",
        "created_at",
        "updated_at",
        "last_login_at",
    )

@admin.register(SocialAccount)
class SocialAccountAdmin(admin.ModelAdmin):
    list_display = (
        "provider",
        "social_uid",
        "nickname",
        "linked_user",
        "linked_groups",
        "user_is_active",
        "last_login_at",
    )
    list_filter = ("provider", "user__is_active", "created_at", "last_login_at")
    search_fields = ("social_uid", "nickname", "user__username", "user__first_name")
    autocomplete_fields = ("user",)
    list_select_related = ("user",)
    ordering = ("provider", "social_uid")
    actions = ("unlink_selected_accounts", "clear_selected_access_tokens")
    readonly_fields = (
        "created_at",
        "updated_at",
        "last_login_at",
        "avatar_preview",
        "raw_profile_pretty",
    )
    fields = (
        "user",
        "provider",
        "social_uid",
        "nickname",
        "avatar_url",
        "avatar_preview",
        "location",
        "gender",
        "ip",
        "access_token",
        "created_at",
        "updated_at",
        "last_login_at",
        "raw_profile_pretty",
    )

    @admin.display(ordering="user__username", description="User")
    def linked_user(self, obj):
        return obj.user.username

    @admin.display(description="Groups")
    def linked_groups(self, obj):
        groups = list(obj.user.groups.values_list("name", flat=True))
        return ", ".join(groups) if groups else "-"

    @admin.display(boolean=True, ordering="user__is_active", description="Active")
    def user_is_active(self, obj):
        return obj.user.is_active

    @admin.display(description="Avatar Preview")
    def avatar_preview(self, obj):
        if not obj.avatar_url:
            return "-"
        return format_html(
            '<img src="{}" alt="avatar" style="max-height:48px;border-radius:4px;" />',
            obj.avatar_url,
        )

    @admin.display(description="Raw Profile")
    def raw_profile_pretty(self, obj):
        return json.dumps(obj.raw_profile or {}, ensure_ascii=False, indent=2)

    @admin.action(description="Unlink selected social accounts")
    def unlink_selected_accounts(self, request, queryset):
        count = queryset.count()
        queryset.delete()
        self.message_user(request, f"Unlinked {count} social account(s).")

    @admin.action(description="Clear selected access tokens")
    def clear_selected_access_tokens(self, request, queryset):
        count = queryset.update(access_token="")
        self.message_user(request, f"Cleared access tokens for {count} account(s).")


# Define a new User admin
class UserAdmin(BaseUserAdmin):
    inlines = (SteamPlayerInline, DjangoAPIKeyInline, SocialAccountInline)
    # inlines = [SteamPlayerInline]


class DjangoAPIKeyAdmin(admin.ModelAdmin):
    list_display = ("user", "api_key", "date_created", "date_modified", "notes")
    list_filter = ("user",)
    search_fields = ("notes",)

    def get_form(self, request, obj=None, **kwargs):
        form = super().get_form(request, obj, **kwargs)
        return form

    form = DjangoAPIKeyAdminForm


# Re-register UserAdmin
admin.site.unregister(User)
admin.site.register(User, UserAdmin)
admin.site.register(DjangoAPIKey, DjangoAPIKeyAdmin)
