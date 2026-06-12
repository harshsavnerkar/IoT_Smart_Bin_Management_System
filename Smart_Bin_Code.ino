#include <Wire.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <DHT.h>
#include <Adafruit_ADS1X15.h>

// =========================
// WIFI CONFIGURATION
// =========================
const char* WIFI_SSID     = "STA-Training";
const char* WIFI_PASSWORD = "Madh@54321";

// =========================
// THINGSPEAK CONFIG
// =========================
const char* THINGSPEAK_API_KEY = "WOF90W5ODSWQQT2Z";
const char* THINGSPEAK_URL = "https://api.thingspeak.com/update";

// =========================
// PIN CONFIGURATION
// =========================
#define TRIG_PIN   5
#define ECHO_PIN   18

#define DHT_PIN    4
#define DHT_TYPE   DHT11

// =========================
// THRESHOLDS
// =========================
#define GAS_HIGH           9600
#define MOISTURE_HIGH     19200
#define HUMIDITY_HIGH        75
#define TEMP_HIGH            35
#define BIN_FULL_DISTANCE    10

// =========================
// OBJECTS
// =========================
DHT dht(DHT_PIN, DHT_TYPE);
Adafruit_ADS1115 ads;

// =========================
// WIFI CONNECT
// =========================
void connectWiFi() {

  Serial.print("Connecting to WiFi");

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  Serial.println("WiFi Connected");
  Serial.print("IP Address: ");
  Serial.println(WiFi.localIP());
}

// =========================
// ULTRASONIC DISTANCE
// =========================
float getDistance() {

  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);

  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);

  digitalWrite(TRIG_PIN, LOW);

  long duration = pulseIn(ECHO_PIN, HIGH, 40000);

  if (duration == 0) {
    return -1;
  }

  float distance = duration * 0.0343 / 2;

  return distance;
}

// =========================
// AVERAGE DISTANCE
// =========================
float getAverageDistance(int samples = 5) {

  float total = 0;
  int valid = 0;

  for (int i = 0; i < samples; i++) {

    float d = getDistance();

    if (d > 0) {
      total += d;
      valid++;
    }

    delay(60);
  }

  if (valid == 0) {
    return -1;
  }

  return total / valid;
}

// =========================
// THINGSPEAK UPLOAD
// =========================
void uploadToThingSpeak(int gas, int moisture, float temp, float hum, float dist) {

  if (WiFi.status() != WL_CONNECTED) {

    Serial.println("WiFi Disconnected");
    connectWiFi();
  }

  String url = String(THINGSPEAK_URL) +
               "?api_key=" + THINGSPEAK_API_KEY +
               "&field1=" + String(gas) +
               "&field2=" + String(moisture) +
               "&field3=" + String(temp, 1) +
               "&field4=" + String(hum, 1) +
               "&field5=" + String(dist, 2);

  HTTPClient http;

  http.begin(url);

  int httpCode = http.GET();

  if (httpCode > 0) {

    String response = http.getString();

    Serial.print("ThingSpeak Response: ");
    Serial.println(response);

    if (response != "0") {

      Serial.println("Data Uploaded Successfully");

    } else {

      Serial.println("Upload Failed");
    }

  } else {

    Serial.print("HTTP Error: ");
    Serial.println(httpCode);
  }

  http.end();
}

// =========================
// SETUP
// =========================
void setup() {

  Serial.begin(115200);

  // Ultrasonic
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  // DHT11
  dht.begin();

  // ADS1115
  Wire.begin();

  if (!ads.begin(0x48)) {

    Serial.println("ADS1115 NOT FOUND");

    while (1);
  }

  ads.setGain(GAIN_ONE);

  Serial.println("Smart Waste Bin Monitoring System");

  // Connect WiFi Automatically
  connectWiFi();
}

// =========================
// LOOP
// =========================
void loop() {

  // MQ135 Gas Sensor
  int gasValue = max((int)ads.readADC_SingleEnded(0), 0);

  // Moisture Sensor
  int moistureValue = max((int)ads.readADC_SingleEnded(1), 0);

  // DHT11
  float temperature = dht.readTemperature();
  float humidity = dht.readHumidity();

  // Ultrasonic
  float distance = getAverageDistance();

  // =========================
  // DISPLAY VALUES
  // =========================
  Serial.println("--------------------------------");

  Serial.print("Gas Value: ");
  Serial.println(gasValue);

  Serial.print("Moisture Value: ");
  Serial.println(moistureValue);

  Serial.print("Temperature: ");
  Serial.print(temperature);
  Serial.println(" C");

  Serial.print("Humidity: ");
  Serial.print(humidity);
  Serial.println(" %");

  if (distance > 0) {

    Serial.print("Distance: ");
    Serial.print(distance);
    Serial.println(" cm");

  } else {

    Serial.println("Ultrasonic Sensor Error");
  }

  // =========================
  // ALERTS
  // =========================
  if (distance > 0 && distance <= BIN_FULL_DISTANCE) {

    Serial.println("ALERT: Bin is FULL");
  }

  if (gasValue >= GAS_HIGH) {

    Serial.println("ALERT: Bad Smell Detected");
  }

  if (moistureValue >= MOISTURE_HIGH) {

    Serial.println("ALERT: Wet Waste Detected");
  }

  // =========================
  // THINGSPEAK UPLOAD
  // =========================
  uploadToThingSpeak(
    gasValue,
    moistureValue,
    temperature,
    humidity,
    distance
  );

  Serial.println("--------------------------------");

  // ThingSpeak needs minimum 15 sec delay
  delay(20000);
}