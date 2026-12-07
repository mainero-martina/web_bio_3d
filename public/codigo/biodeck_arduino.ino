#include <Servo.h>

Servo servo1;
Servo servo2;

const int SERVO_PIN1 = 9;
const int SERVO_PIN2 = 10;
const int CENTRO     = 90;
const int AMPLITUD   = 45;
const int BPM_MS      = 600;   // pausa larga entre latidos
const int FASE_MS     = 150;   // duracion de cada fase del latido

const int BTN_ARRIBA    = 5;
const int BTN_ABAJO     = 6;
const int BTN_IZQUIERDA = 7;
const int BTN_DERECHA   = 8;

const int TOUCH1 = 11;
const int TOUCH2 = 12;
const int TOUCH3 = 13;

const unsigned long DEBOUNCE_MS = 50;  // tiempo minimo de estabilidad para aceptar un cambio

// -- Estado de debounce para botones (4) --
bool btnEstable[4]        = {false, false, false, false};
bool btnUltimaLectura[4]  = {false, false, false, false};
unsigned long btnUltimoCambio[4] = {0, 0, 0, 0};
bool btnEnviado[4]        = {false, false, false, false};  // para no repetir mientras sigue apretado

// -- Estado de debounce para touch (3) --
bool touchEstable[3]       = {false, false, false};
bool touchUltimaLectura[3] = {false, false, false};
unsigned long touchUltimoCambio[3] = {0, 0, 0};
bool touchEnviado[3]       = {false, false, false};

// -- Latido no-bloqueante: estados de la animacion --
enum FaseLatido { EXPANDIR, CONTRAER, PAUSA };
FaseLatido faseActual   = EXPANDIR;
unsigned long tUltimoCambioLatido = 0;

void setup() {
  Serial.begin(9600);

  servo1.attach(SERVO_PIN1);
  servo2.attach(SERVO_PIN2);
  servo1.write(CENTRO);
  servo2.write(CENTRO);
  delay(100);  // esto es solo al arrancar, una vez, no afecta la latencia despues

  pinMode(BTN_ARRIBA,    INPUT_PULLUP);
  pinMode(BTN_ABAJO,     INPUT_PULLUP);
  pinMode(BTN_IZQUIERDA, INPUT_PULLUP);
  pinMode(BTN_DERECHA,   INPUT_PULLUP);

  pinMode(TOUCH1, INPUT);
  pinMode(TOUCH2, INPUT);
  pinMode(TOUCH3, INPUT);

  tUltimoCambioLatido = millis();
}

void actualizarLatido() {
  unsigned long ahora = millis();

  switch (faseActual) {
    case EXPANDIR:
      if (ahora - tUltimoCambioLatido >= FASE_MS) {
        servo1.write(CENTRO - AMPLITUD);
        servo2.write(CENTRO + AMPLITUD);
        faseActual = CONTRAER;
        tUltimoCambioLatido = ahora;
      }
      break;

    case CONTRAER:
      if (ahora - tUltimoCambioLatido >= FASE_MS) {
        servo1.write(CENTRO);
        servo2.write(CENTRO);
        faseActual = PAUSA;
        tUltimoCambioLatido = ahora;
      }
      break;

    case PAUSA:
      if (ahora - tUltimoCambioLatido >= BPM_MS) {
        servo1.write(CENTRO + AMPLITUD);
        servo2.write(CENTRO - AMPLITUD);
        faseActual = EXPANDIR;
        tUltimoCambioLatido = ahora;
      }
      break;
  }
}

// Debounce generico: recibe la lectura cruda y devuelve true SOLO en el
// instante exacto en que se confirma un flanco de subida (false->true)
// ya estabilizado durante DEBOUNCE_MS.
bool detectarFlanco(bool lecturaCruda, bool &ultimaLectura, bool &estable,
                     unsigned long &ultimoCambio, bool &yaEnviado) {
  unsigned long ahora = millis();

  if (lecturaCruda != ultimaLectura) {
    ultimoCambio = ahora;      // la señal se movio, reiniciamos el conteo
    ultimaLectura = lecturaCruda;
  }

  if (ahora - ultimoCambio >= DEBOUNCE_MS) {
    // la señal esta quieta hace mas de DEBOUNCE_MS: la aceptamos como real
    if (lecturaCruda != estable) {
      estable = lecturaCruda;
      if (estable && !yaEnviado) {
        yaEnviado = true;
        return true;  // flanco de subida confirmado, mandar UNA vez
      }
      if (!estable) {
        yaEnviado = false;  // se solto: habilitado para el proximo toque
      }
    }
  }
  return false;
}

void loop() {
  // Botones (direcciones)
  bool btnCrudo[4] = {
    !digitalRead(BTN_ARRIBA),
    !digitalRead(BTN_ABAJO),
    !digitalRead(BTN_IZQUIERDA),
    !digitalRead(BTN_DERECHA)
  };
  const char* nombresBtn[4] = {"arriba", "abajo", "izquierda", "derecha"};
  for (int i = 0; i < 4; i++) {
    if (detectarFlanco(btnCrudo[i], btnUltimaLectura[i], btnEstable[i],
                        btnUltimoCambio[i], btnEnviado[i])) {
      Serial.println(nombresBtn[i]);
    }
  }

  // Touch
  bool touchCrudo[3] = {
    digitalRead(TOUCH1),
    digitalRead(TOUCH2),
    digitalRead(TOUCH3)
  };
  const char* nombresTouch[3] = {"TOUCH1", "TOUCH2", "TOUCH3"};
  for (int i = 0; i < 3; i++) {
    if (detectarFlanco(touchCrudo[i], touchUltimaLectura[i], touchEstable[i],
                        touchUltimoCambio[i], touchEnviado[i])) {
      Serial.println(nombresTouch[i]);
    }
  }

  // Latido: se actualiza solo, sin frenar el resto del loop
  actualizarLatido();
}
