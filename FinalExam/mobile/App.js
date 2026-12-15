
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
} from "react-native";

import AsyncStorage from "@react-native-async-storage/async-storage";
import LoginScreen from "./screens/LoginScreen";
import api, { setAuthToken } from "./api/api";

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    checkLogin();
  }, []);

  const checkLogin = async () => {
    try {
      const token = await AsyncStorage.getItem("token");

      if (token) {
        setAuthToken(token);
        const response = await api.get("/auth/me");

        if (response.data.success) {
          setUser(response.data.user);
        } else {
          await logout();
        }
      }
    } catch (error) {
      console.log("CHECK LOGIN ERROR:", error.message);
      await AsyncStorage.removeItem("token");
      await AsyncStorage.removeItem("user");
      setAuthToken(null);
    } finally {
      setChecking(false);
    }
  };

  const logout = async () => {
    await AsyncStorage.removeItem("token");
    await AsyncStorage.removeItem("user");
    setAuthToken(null);
    setUser(null);
  };

  if (checking) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  if (!user) {
    return <LoginScreen onLoginSuccess={setUser} />;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>STAFF SHIFT</Text>
      <Text style={styles.welcome}>Đăng nhập thành công!</Text>

      <Text style={styles.info}>Tài khoản: {user.username}</Text>
      <Text style={styles.info}>Vai trò: {user.role}</Text>

      <TouchableOpacity style={styles.button} onPress={logout}>
        <Text style={styles.buttonText}>ĐĂNG XUẤT</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F1F5F9",
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#2563EB",
  },
  welcome: {
    fontSize: 20,
    fontWeight: "bold",
    marginTop: 25,
    color: "#1E293B",
  },
  info: {
    fontSize: 16,
    marginTop: 12,
    color: "#475569",
  },
  button: {
    marginTop: 30,
    backgroundColor: "#DC2626",
    padding: 15,
    borderRadius: 10,
    width: 160,
  },
  buttonText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "bold",
  },
});
