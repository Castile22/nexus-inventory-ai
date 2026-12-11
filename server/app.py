from flask import Flask
from analytics import analytics_bp

app = Flask(__name__)
app.register_blueprint(analytics_bp, url_prefix='/api/analytics')
if __name__ == '__main__':
    app.run(debug=True)
