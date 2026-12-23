import React, { useState, useEffect } from "react";
import { Image, TouchableOpacity, ScrollView } from "react-native";
import * as ImagePicker from "expo-image-picker";
import PageHeader from "@components/app/header/PageHeader";
import PageWrapper from "@components/app/PageWrapper";
import Box from "@components/atoms/Box";
import Text from "@components/atoms/Text";
import { capitalizeString } from "@utils/helpers";
import Button from "@components/atoms/Button";
import { uploadProfileImage } from "@utils/services/authServices";
import Toast from "react-native-toast-message";
import { authActions } from "@features/auth/context/slice";
import { useSelector, useDispatch } from "react-redux";
import { useNavigation } from "@react-navigation/native";
import { ArrowLeft, Camera, Mail, MapPin, Phone, User } from "lucide-react-native";
import { constants, theme } from "@utils/styles/theme";

interface DetailItem {
  label: string;
  value: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
}

interface DetailSectionProps {
  title: string;
  items: DetailItem[];
}

const DetailSection: React.FC<DetailSectionProps> = ({ title, items }) => (
  <Box width="100%" mb="md">
    <Text variant="lgBold" color="textPrimary" mb="base">
      {title}
    </Text>
    <Box backgroundColor="backgroundSecondary" borderRadius="sm" px="md">
      {items.map((item, index) => {
        const IconComponent = item.icon;
        const isLast = index === items.length - 1;

        return (
          <Box
            key={item.label}
            flexDirection="row"
            alignItems="center"
            gap="md"
            py="sm"
            style={
              isLast
                ? undefined
                : {
                  borderBottomWidth: 1,
                  borderBottomColor: theme.colors.borderSecondary,
                }
            }
          >
            <Box width={28} alignItems="center" justifyContent="center">
              <IconComponent size={22} color={theme.colors.PrimaryGreen} />
            </Box>
            <Box flex={1}>
              <Text variant="xs" color="textSecondary" mb="xs">
                {item.label}
              </Text>
              <Text variant="md" color="textPrimary">
                {item.value}
              </Text>
            </Box>
          </Box>
        );
      })}
    </Box>
  </Box>
);

const PersonalInfoScreen: React.FC = () => {
  const dispatch = useDispatch();
  const navigation = useNavigation();

  // Use useSelector to make the component reactive to store changes
  const user = useSelector((state: any) => state["feature/auth"].user);
  const defaultImage = require("../../../../assets/images/profile.png");

  const [profileImage, setProfileImage] = useState<string | undefined>(
    user?.profileImageFileUrl
  );
  const [newImageUri, setNewImageUri] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setProfileImage(user?.profileImageFileUrl);
  }, [user?.profileImageFileUrl]);

  const handleImagePick = async () => {
    try {
      // Request permissions for Android
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (status !== 'granted') {
        Toast.show({
          type: 'error',
          text1: 'Permission Required',
          text2: 'Please grant photo library access to change your profile picture',
        });
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"], // Fixed deprecated syntax
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const selectedUri = result.assets[0].uri;
        setNewImageUri(selectedUri);
        setProfileImage(selectedUri);
      }
    } catch (err) {
      console.error("Picker Error:", err);
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: 'Failed to pick image. Please try again.',
      });
    }
  };

  const handleSave = async () => {
    if (!newImageUri) {
      console.warn("Abort: No new image URI to upload");
      return;
    }

    setLoading(true);

    const formData = new FormData();
    formData.append("file", {
      uri: newImageUri,
      name: "profile_photo.jpg",
      type: "image/jpeg",
    } as any);

    try {
      const response = await uploadProfileImage(formData);
      const newRemoteUrl = response?.data?.profileImageFileUrl;

      if (newRemoteUrl) {
        dispatch(authActions.setProfileImage(newRemoteUrl));
        setNewImageUri(undefined);

        Toast.show({
          type: "success",
          text1: "Success",
          text2: "Profile photo updated successfully.",
        });
      } else {
        console.warn("API Success, but URL was missing in response body");
      }
    } catch (error: any) {
      if (error.response) {
        Toast.show({
          type: "error",
          text1: "Upload Failed",
          text2: error.response.data?.message || "Server error occurred",
        });
      } else {
        Toast.show({
          type: "error",
          text1: "Network Error",
          text2: "Could not connect to server",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const fullName =
    capitalizeString(
      [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim()
    ) || "User";

  const sections: DetailSectionProps[] = [
    {
      title: "Contact details",
      items: [
        {
          label: "Email",
          value: user?.email || "Not provided",
          icon: Mail,
        },
        {
          label: "Mobile number",
          value: user?.mobileNumber || "Not provided",
          icon: Phone,
        },
      ],
    },
    {
      title: "Personal details",
      items: [
        {
          label: "City",
          value: capitalizeString(user?.city || "Not provided"),
          icon: MapPin,
        },
        {
          label: "Gender",
          value: capitalizeString(user?.gender || "Not provided"),
          icon: User,
        },
      ],
    },
  ];

  return (
    <PageWrapper>
      <PageHeader
        title="Profile"
        leftComponent={
          <Box flexDirection="row" alignItems="center" gap="md">
            <TouchableOpacity onPress={() => navigation.goBack()}>
              <ArrowLeft size={30} color={theme.colors.PrimaryGreen} />
            </TouchableOpacity>
            <Text color="PrimaryGreen" variant="xlBold" numberOfLines={1}>
              Profile
            </Text>
          </Box>
        }
      />
      <Box flex={1}>
        <ScrollView
          overScrollMode="never"
          showsVerticalScrollIndicator={false}
          style={{ width: "100%" }}
          contentContainerStyle={{ alignItems: "center", paddingTop: 12, paddingBottom: 30 }}
        >
          {/* Profile Image Section */}
          <TouchableOpacity
            activeOpacity={constants.activeOpacity}
            onPress={handleImagePick}
            style={{ position: "relative", alignItems: "center", justifyContent: "center" }}
          >
            <Image
              source={profileImage ? { uri: profileImage } : defaultImage}
              style={{ width: 120, height: 120, borderRadius: 60 }}
            />
            <Box
              position="absolute"
              bottom={0}
              right={0}
              width={36}
              height={36}
              borderRadius="full"
              backgroundColor="PrimaryGreen"
              alignItems="center"
              justifyContent="center"
              style={{
                borderWidth: 2.5,
                borderColor: theme.colors.PrimaryBlack,
              }}
            >
              <Camera size={18} color={theme.colors.PrimaryBlack} strokeWidth={2.2} />
            </Box>
          </TouchableOpacity>

          <Text variant="xlBold" color="textPrimary" textAlign="center" mt="md" mb="xl">
            {fullName}
          </Text>

          {newImageUri && (
            <Box width="55%" mb="md">
              <Button
                onPress={handleSave}
                title="Save Changes"
                type="outline"
                isLoading={loading}
              />
            </Box>
          )}

          {sections.map((section) => (
            <DetailSection
              key={section.title}
              title={section.title}
              items={section.items}
            />
          ))}
        </ScrollView>
      </Box>
    </PageWrapper>
  );
};

export default PersonalInfoScreen;
